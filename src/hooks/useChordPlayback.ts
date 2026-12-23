import { useCallback, useEffect, useRef, useState } from 'react'
import { CHORDS } from '../data/chords'
import type { ChordDefinition, ChordId, PlaybackSpeed } from '../types/guitar'
import {
  playChordStrum,
  playMetronomeClick,
  unlockAudioContext,
} from '../utils/audioSynth'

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
  togglePlay: () => void
  pause: () => void
  setSpeed: (speed: PlaybackSpeed) => void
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

  // Referencias sincronizadas para evitar reiniciar el intervalo al silenciar o cambiar de acorde
  const stepIndexRef = useRef<number>(currentStepIndex)
  const activeChordRef = useRef<ChordId>(activeChordId)
  const beatRef = useRef<number>(currentBeat)
  const subdivisionRef = useRef<number>(currentSubdivision)
  const chordEighthRef = useRef<number>(-1)
  const isPlayingRef = useRef<boolean>(isPlaying)
  const isMutedRef = useRef<boolean>(isMuted)
  const progressionRef = useRef<readonly ChordId[]>(progression)
  const onTransitionRef = useRef(options.onChordTransition)

  stepIndexRef.current = currentStepIndex
  activeChordRef.current = activeChordId
  beatRef.current = currentBeat
  subdivisionRef.current = currentSubdivision
  isPlayingRef.current = isPlaying
  isMutedRef.current = isMuted
  progressionRef.current = progression
  onTransitionRef.current = options.onChordTransition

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

  const triggerBeatAudio = useCallback((beatNumber: number, chordId: ChordId) => {
    if (isMutedRef.current) return
    playMetronomeClick(beatNumber)
    if (beatNumber === 1) {
      playChordStrum(CHORDS[chordId])
    }
  }, [])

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

      // Los índices pares (0, 2, 4, 6) corresponden a los pulsos 1, 2, 3 y 4 del compás
      if (nextBarSub % 2 === 0) {
        const nextBeat = nextBarSub / 2 + 1

        if (nextChordEighth === 0) {
          const nextIdx = (stepIndexRef.current + 1) % currentProg.length
          const nextId = currentProg[nextIdx]
          commitChordChange(nextId, nextIdx)
          beatRef.current = 1
          setCurrentBeat(1)
          triggerBeatAudio(1, nextId)
        } else {
          beatRef.current = nextBeat
          setCurrentBeat(nextBeat)
          triggerBeatAudio(nextBeat, activeChordRef.current)
        }
      }
    }, eighthDurationMs)

    return () => window.clearInterval(timerId)
  }, [
    isPlaying,
    speed,
    baseBpm,
    barsPerChord,
    beatsPerChord,
    commitChordChange,
    triggerBeatAudio,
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
      triggerBeatAudio(startingBeat, activeChordRef.current)
    }
  }, [triggerBeatAudio])

  const selectChord = useCallback(
    (chordId: ChordId) => {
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
        triggerBeatAudio(1, chordId)
      }
    },
    [commitChordChange, isPlaying, triggerBeatAudio],
  )

  const selectStep = useCallback(
    (stepIndex: number) => {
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
        triggerBeatAudio(1, chordId)
      }
    },
    [commitChordChange, isPlaying, triggerBeatAudio],
  )

  const setSpeed = useCallback((nextSpeed: PlaybackSpeed) => {
    setSpeedState(nextSpeed)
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
    togglePlay,
    pause,
    setSpeed,
    selectChord,
    selectStep,
    loadProgression,
    toggleMute,
    reset,
  }
}
