import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ensureTouchAudioUnlock,
  getMasterVolume,
  playAcousticStrum,
  playBassRootPluck,
  playMetronomeClick,
  setMasterVolume,
  unlockAudioContext,
} from '../audio/acousticEngine'
import { CHORDS } from '../data/chords'
import {
  getStrummingPatternById,
  type StrummingPatternId,
} from '../data/strumming'
import type { ChordDefinition, ChordId, PlaybackSpeed } from '../types/guitar'

export const DEFAULT_CHORD_PROGRESSION: readonly ChordId[] = [
  'Em',
  'Am',
  'D',
  'G',
  'C',
  'E',
] as const

export const BEATS_PER_MEASURE = 4
const BASE_BPM = 80

export interface UseChordPlaybackOptions {
  progression?: readonly ChordId[]
  beatsPerChord?: number
  initialSpeed?: PlaybackSpeed
  strummingPatternId?: StrummingPatternId
  onChordTransition?: (chordId: ChordId) => void
}

export interface LoadProgressionConfig {
  speed?: PlaybackSpeed
  baseBpm?: number
  barsPerChord?: 1 | 2
}

export interface ChordPlaybackState {
  progression: readonly ChordId[]
  currentStepIndex: number
  activeChordId: ChordId
  activeChord: ChordDefinition
  previousChordId: ChordId | null
  previousChord: ChordDefinition | null
  nextChordId: ChordId
  nextChord: ChordDefinition
  transitionKey: number
  isPlaying: boolean
  speed: PlaybackSpeed
  baseBpm: number
  bpm: number
  barsPerChord: 1 | 2
  currentBeat: number
  currentSubdivision: number
  beatsPerChord: number
  isMuted: boolean
  volume: number
  togglePlay: () => void
  pause: () => void
  setSpeed: (speed: PlaybackSpeed) => void
  setVolume: (volume: number) => void
  selectChord: (chordId: ChordId) => void
  selectStep: (stepIndex: number) => void
  loadProgression: (
    nextProgression: readonly ChordId[],
    nextSpeedOrConfig?: PlaybackSpeed | LoadProgressionConfig,
  ) => void
  toggleMute: () => void
  reset: () => void
}

export function useChordPlayback(
  options: UseChordPlaybackOptions = {},
): ChordPlaybackState {
  const initialProgression =
    options.progression && options.progression.length > 0
      ? options.progression
      : DEFAULT_CHORD_PROGRESSION
  const beatsPerChord = options.beatsPerChord ?? BEATS_PER_MEASURE
  const strummingPatternId: StrummingPatternId =
    options.strummingPatternId ?? 'pop-4-4'

  const [progression, setProgression] =
    useState<readonly ChordId[]>(initialProgression)
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0)
  const [activeChordId, setActiveChordId] = useState<ChordId>(
    initialProgression[0],
  )
  const [previousChordId, setPreviousChordId] = useState<ChordId | null>(null)
  const [transitionKey, setTransitionKey] = useState<number>(0)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [speed, setSpeedState] = useState<PlaybackSpeed>(
    options.initialSpeed ?? 1,
  )
  const [baseBpm, setBaseBpm] = useState<number>(BASE_BPM)
  const [barsPerChord, setBarsPerChord] = useState<1 | 2>(1)
  const [currentBeat, setCurrentBeat] = useState<number>(0)
  const [currentSubdivision, setCurrentSubdivision] = useState<number>(-1)
  const [isMuted, setIsMuted] = useState<boolean>(false)
  const [volume, setVolumeState] = useState<number>(() => getMasterVolume())

  // Referencias sincronizadas para evitar reiniciar el intervalo al silenciar o cambiar patrón
  const stepIndexRef = useRef<number>(currentStepIndex)
  const activeChordRef = useRef<ChordId>(activeChordId)
  const beatRef = useRef<number>(currentBeat)
  const subdivisionRef = useRef<number>(currentSubdivision)
  const chordEighthRef = useRef<number>(-1)
  const isPlayingRef = useRef<boolean>(isPlaying)
  const isMutedRef = useRef<boolean>(isMuted)
  const progressionRef = useRef<readonly ChordId[]>(progression)
  const strummingIdRef = useRef<StrummingPatternId>(strummingPatternId)
  const onTransitionRef = useRef(options.onChordTransition)

  stepIndexRef.current = currentStepIndex
  activeChordRef.current = activeChordId
  beatRef.current = currentBeat
  subdivisionRef.current = currentSubdivision
  isPlayingRef.current = isPlaying
  isMutedRef.current = isMuted
  progressionRef.current = progression
  strummingIdRef.current = strummingPatternId
  onTransitionRef.current = options.onChordTransition

  // Desbloqueo automático de AudioContext en el primer toque (iOS / Android)
  useEffect(() => {
    ensureTouchAudioUnlock()
  }, [])

  const bpm = Math.round(baseBpm * speed)
  const nextStepIndex = (currentStepIndex + 1) % progression.length
  const nextChordId = progression[nextStepIndex]

  const commitChordChange = useCallback(
    (nextId: ChordId, nextIndex: number) => {
      const prevId = activeChordRef.current
      if (prevId !== nextId) {
        setPreviousChordId(prevId)
        setActiveChordId(nextId)
        setTransitionKey((k) => k + 1)
        onTransitionRef.current?.(nextId)
      }
      setCurrentStepIndex(nextIndex)
      stepIndexRef.current = nextIndex
      activeChordRef.current = nextId
    },
    [],
  )

  const triggerSubdivisionAudio = useCallback(
    (barSubdivision: number, chordId: ChordId) => {
      if (isMutedRef.current) return

      const chord = CHORDS[chordId]
      const pattern = getStrummingPatternById(strummingIdRef.current)
      const step = pattern.steps[barSubdivision]

      // Clic suave de metrónomo en los 4 pulsos principales del compás
      if (barSubdivision % 2 === 0) {
        const beatNumber = barSubdivision / 2 + 1
        playMetronomeClick(beatNumber)
      }

      if (!step || step.action === 'rest') return

      // Estilo Balada: bajo tónica en tiempo 1 + rasgueo abierto en los siguientes tiempos
      if (step.bassPluck) {
        playBassRootPluck(chord, step.velocity)
        return
      }

      playAcousticStrum(chord, {
        direction: step.action,
        velocity: step.velocity,
        accent: step.accent,
        staggerMs: step.action === 'down' ? 19 : 16,
      })
    },
    [],
  )

  // Motor rítmico en corcheas (8 pasos por compás 4/4, soporta 1 o 2 compases por acorde)
  useEffect(() => {
    if (!isPlaying) return

    const eighthsPerBar = beatsPerChord * 2
    const totalEighthsPerChord = eighthsPerBar * barsPerChord
    const eighthDurationMs = Math.round(60_000 / (baseBpm * speed) / 2)

    const timerId = window.setInterval(() => {
      const currentProg = progressionRef.current
      const nextChordEighth =
        chordEighthRef.current < 0 ||
        chordEighthRef.current >= totalEighthsPerChord - 1
          ? 0
          : chordEighthRef.current + 1

      chordEighthRef.current = nextChordEighth
      const nextBarSub = nextChordEighth % eighthsPerBar
      subdivisionRef.current = nextBarSub
      setCurrentSubdivision(nextBarSub)

      let targetChordId = activeChordRef.current

      if (nextBarSub % 2 === 0) {
        const nextBeat = nextBarSub / 2 + 1

        if (nextChordEighth === 0) {
          const nextIdx = (stepIndexRef.current + 1) % currentProg.length
          targetChordId = currentProg[nextIdx]
          commitChordChange(targetChordId, nextIdx)
          beatRef.current = 1
          setCurrentBeat(1)
        } else {
          beatRef.current = nextBeat
          setCurrentBeat(nextBeat)
        }
      }

      triggerSubdivisionAudio(nextBarSub, targetChordId)
    }, eighthDurationMs)

    return () => window.clearInterval(timerId)
  }, [
    isPlaying,
    speed,
    baseBpm,
    barsPerChord,
    beatsPerChord,
    commitChordChange,
    triggerSubdivisionAudio,
  ])

  const togglePlay = useCallback(() => {
    unlockAudioContext()
    const nextPlaying = !isPlayingRef.current
    isPlayingRef.current = nextPlaying
    setIsPlaying(nextPlaying)

    if (nextPlaying) {
      const startingBeat = beatRef.current === 0 ? 1 : beatRef.current
      const startingSub = (startingBeat - 1) * 2
      beatRef.current = startingBeat
      subdivisionRef.current = startingSub
      chordEighthRef.current = startingSub
      setCurrentBeat(startingBeat)
      setCurrentSubdivision(startingSub)
      triggerSubdivisionAudio(startingSub, activeChordRef.current)
    }
  }, [triggerSubdivisionAudio])

  const selectChord = useCallback(
    (chordId: ChordId) => {
      unlockAudioContext()
      const idxInProgression = progressionRef.current.indexOf(chordId)
      const targetIndex =
        idxInProgression >= 0 ? idxInProgression : stepIndexRef.current

      commitChordChange(chordId, targetIndex)

      if (isPlaying) {
        beatRef.current = 1
        subdivisionRef.current = 0
        chordEighthRef.current = 0
        setCurrentBeat(1)
        setCurrentSubdivision(0)
        triggerSubdivisionAudio(0, chordId)
      }
    },
    [commitChordChange, isPlaying, triggerSubdivisionAudio],
  )

  const selectStep = useCallback(
    (stepIndex: number) => {
      unlockAudioContext()
      const currentProg = progressionRef.current
      const clampedIndex =
        ((stepIndex % currentProg.length) + currentProg.length) %
        currentProg.length
      const chordId = currentProg[clampedIndex]
      commitChordChange(chordId, clampedIndex)

      if (isPlaying) {
        beatRef.current = 1
        subdivisionRef.current = 0
        chordEighthRef.current = 0
        setCurrentBeat(1)
        setCurrentSubdivision(0)
        triggerSubdivisionAudio(0, chordId)
      }
    },
    [commitChordChange, isPlaying, triggerSubdivisionAudio],
  )

  const setSpeed = useCallback((nextSpeed: PlaybackSpeed) => {
    setSpeedState(nextSpeed)
  }, [])

  const setVolume = useCallback((nextVolume: number) => {
    unlockAudioContext()
    const clamped = Math.max(0, Math.min(1, nextVolume))
    setVolumeState(clamped)
    setMasterVolume(clamped)
    if (clamped > 0 && isMutedRef.current) {
      isMutedRef.current = false
      setIsMuted(false)
    }
  }, [])

  const pause = useCallback(() => {
    isPlayingRef.current = false
    setIsPlaying(false)
  }, [])

  const loadProgression = useCallback(
    (
      nextProgression: readonly ChordId[],
      nextSpeedOrConfig?: PlaybackSpeed | LoadProgressionConfig,
    ) => {
      if (nextProgression.length === 0) return
      progressionRef.current = nextProgression
      setProgression(nextProgression)

      if (typeof nextSpeedOrConfig === 'number') {
        setSpeedState(nextSpeedOrConfig)
        setBaseBpm(BASE_BPM)
        setBarsPerChord(1)
      } else if (nextSpeedOrConfig) {
        if (nextSpeedOrConfig.speed !== undefined) {
          setSpeedState(nextSpeedOrConfig.speed)
        }
        setBaseBpm(nextSpeedOrConfig.baseBpm ?? BASE_BPM)
        setBarsPerChord(nextSpeedOrConfig.barsPerChord ?? 1)
      }

      isPlayingRef.current = false
      setIsPlaying(false)
      beatRef.current = 0
      subdivisionRef.current = -1
      chordEighthRef.current = -1
      setCurrentBeat(0)
      setCurrentSubdivision(-1)
      commitChordChange(nextProgression[0], 0)
    },
    [commitChordChange],
  )

  const toggleMute = useCallback(() => {
    unlockAudioContext()
    setIsMuted((prev) => !prev)
  }, [])

  const reset = useCallback(() => {
    const firstChordId = progressionRef.current[0]
    setIsPlaying(false)
    beatRef.current = 0
    subdivisionRef.current = -1
    chordEighthRef.current = -1
    setCurrentBeat(0)
    setCurrentSubdivision(-1)
    commitChordChange(firstChordId, 0)
  }, [commitChordChange])

  return {
    progression,
    currentStepIndex,
    activeChordId,
    activeChord: CHORDS[activeChordId],
    previousChordId,
    previousChord: previousChordId ? CHORDS[previousChordId] : null,
    nextChordId,
    nextChord: CHORDS[nextChordId],
    transitionKey,
    isPlaying,
    speed,
    baseBpm,
    bpm,
    barsPerChord,
    currentBeat,
    currentSubdivision,
    beatsPerChord,
    isMuted,
    volume,
    togglePlay,
    pause,
    setSpeed,
    setVolume,
    selectChord,
    selectStep,
    loadProgression,
    toggleMute,
    reset,
  }
}
