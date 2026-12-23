import { useCallback, useEffect, useRef, useState } from 'react'
import type { StringNumber } from '../types/guitar'

export interface StandardStringInfo {
  stringNumber: StringNumber
  note: string
  spanishName: string
  frequency: number
}

/**
 * Afinación estándar de guitarra acústica (de 6ª Mi grave a 1ª Mi aguda).
 */
export const STANDARD_GUITAR_STRINGS: readonly StandardStringInfo[] = [
  { stringNumber: 6, note: 'E2', spanishName: 'Mi grave', frequency: 82.41 },
  { stringNumber: 5, note: 'A2', spanishName: 'La', frequency: 110.0 },
  { stringNumber: 4, note: 'D3', spanishName: 'Re', frequency: 146.83 },
  { stringNumber: 3, note: 'G3', spanishName: 'Sol', frequency: 196.0 },
  { stringNumber: 2, note: 'B3', spanishName: 'Si', frequency: 246.94 },
  { stringNumber: 1, note: 'E4', spanishName: 'Mi agudo', frequency: 329.63 },
] as const

export type TunerTargetMode = 'auto' | StringNumber
export type TunerMicStatus =
  | 'idle'
  | 'requesting'
  | 'listening'
  | 'denied'
  | 'unavailable'
  | 'error'
export type TunerPitchStatus = 'idle' | 'grave' | 'afinada' | 'aguda'

export interface ChromaticNoteInfo {
  note: string
  pitchClass: string
  octave: number
  centsOff: number
}

export interface GuitarTunerState {
  micStatus: TunerMicStatus
  errorMessage: string | null
  targetMode: TunerTargetMode
  detectedFrequency: number | null
  matchedString: StandardStringInfo
  detectedNote: ChromaticNoteInfo | null
  cents: number
  pitchStatus: TunerPitchStatus
  signalLevel: number
  isListening: boolean
  start: () => Promise<void>
  stop: () => void
  toggle: () => void
  setTargetMode: (mode: TunerTargetMode) => void
}

const NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const

// Rango optimizado para guitarra acústica (~75 Hz a ~360 Hz, con margen para desviaciones)
const MIN_GUITAR_HZ = 72
const MAX_GUITAR_HZ = 370
const IN_TUNE_TOLERANCE_CENTS = 5
const RMS_SILENCE_THRESHOLD = 0.011
const SIGNAL_HOLD_MS = 450

function frequencyToCents(detectedHz: number, targetHz: number): number {
  return 1200 * Math.log2(detectedHz / targetHz)
}

export function frequencyToChromaticNote(frequency: number): ChromaticNoteInfo {
  const midiFloat = 69 + 12 * Math.log2(frequency / 440)
  const midiRounded = Math.round(midiFloat)
  const pitchClassIndex = ((midiRounded % 12) + 12) % 12
  const pitchClass = NOTE_NAMES[pitchClassIndex]
  const octave = Math.floor(midiRounded / 12) - 1
  const centsOff = Math.round((midiFloat - midiRounded) * 100)

  return {
    note: `${pitchClass}${octave}`,
    pitchClass,
    octave,
    centsOff,
  }
}

function findClosestStandardString(frequency: number): StandardStringInfo {
  let closest = STANDARD_GUITAR_STRINGS[0]
  let smallestAbsCents = Infinity

  for (const str of STANDARD_GUITAR_STRINGS) {
    const absCents = Math.abs(frequencyToCents(frequency, str.frequency))
    if (absCents < smallestAbsCents) {
      smallestAbsCents = absCents
      closest = str
    }
  }

  return closest
}

function getStringByNumber(stringNumber: StringNumber): StandardStringInfo {
  return (
    STANDARD_GUITAR_STRINGS.find((s) => s.stringNumber === stringNumber) ??
    STANDARD_GUITAR_STRINGS[0]
  )
}

/**
 * Autocorrelación normalizada (NSDF) optimizada para guitarra acústica (72–370 Hz).
 * Evita errores de octava comunes en cuerdas graves y aplica interpolación parabólica.
 */
function detectFundamentalFrequency(
  buffer: Float32Array,
  sampleRate: number,
): { frequency: number | null; rms: number } {
  const size = buffer.length

  // Calcular media (DC offset) y RMS
  let mean = 0
  for (let i = 0; i < size; i++) {
    mean += buffer[i]
  }
  mean /= size

  let sumSq = 0
  for (let i = 0; i < size; i++) {
    const centered = buffer[i] - mean
    sumSq += centered * centered
  }
  const rms = Math.sqrt(sumSq / size)

  if (rms < RMS_SILENCE_THRESHOLD) {
    return { frequency: null, rms }
  }

  const minLag = Math.max(16, Math.floor(sampleRate / MAX_GUITAR_HZ))
  const maxLag = Math.min(Math.floor(sampleRate / MIN_GUITAR_HZ), Math.floor(size / 2))
  if (maxLag <= minLag + 2) {
    return { frequency: null, rms }
  }

  const windowLen = size - maxLag
  const nsdf = new Float32Array(maxLag + 1)
  let globalMax = -1

  for (let lag = minLag; lag <= maxLag; lag++) {
    let acf = 0
    let energy = 0
    for (let i = 0; i < windowLen; i++) {
      const a = buffer[i] - mean
      const b = buffer[i + lag] - mean
      acf += a * b
      energy += a * a + b * b
    }
    const normalized = energy > 0 ? (2 * acf) / energy : 0
    nsdf[lag] = normalized
    if (normalized > globalMax) {
      globalMax = normalized
    }
  }

  // Requerir claridad tonal mínima para descartar ruido ambiente/percusivo
  if (globalMax < 0.68) {
    return { frequency: null, rms }
  }

  // Seleccionar el primer máximo local fuerte (>= 88% del pico global) para evitar subarmónicos
  const peakThreshold = Math.max(0.68, globalMax * 0.88)
  let bestLag = -1
  let bestPeakVal = -1

  for (let lag = minLag + 1; lag < maxLag; lag++) {
    const val = nsdf[lag]
    if (val >= peakThreshold && val >= nsdf[lag - 1] && val >= nsdf[lag + 1]) {
      bestLag = lag
      bestPeakVal = val
      break
    }
  }

  if (bestLag === -1) {
    for (let lag = minLag; lag <= maxLag; lag++) {
      if (nsdf[lag] > bestPeakVal) {
        bestPeakVal = nsdf[lag]
        bestLag = lag
      }
    }
  }

  if (bestLag <= minLag || bestLag >= maxLag) {
    return { frequency: null, rms }
  }

  // Interpolación parabólica para resolución sub-muestra (< 1 cent)
  const y1 = nsdf[bestLag - 1]
  const y2 = nsdf[bestLag]
  const y3 = nsdf[bestLag + 1]
  const denom = 2 * (y1 - 2 * y2 + y3)
  const shift = denom !== 0 ? Math.max(-0.5, Math.min(0.5, (y1 - y3) / denom)) : 0
  const refinedLag = bestLag + shift
  const frequency = sampleRate / refinedLag

  if (frequency < MIN_GUITAR_HZ || frequency > MAX_GUITAR_HZ) {
    return { frequency: null, rms }
  }

  return { frequency, rms }
}

function getMedian(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid]
}

export function useGuitarTuner(): GuitarTunerState {
  const [micStatus, setMicStatus] = useState<TunerMicStatus>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [targetMode, setTargetModeState] = useState<TunerTargetMode>('auto')
  const [detectedFrequency, setDetectedFrequency] = useState<number | null>(null)
  const [matchedString, setMatchedString] = useState<StandardStringInfo>(
    STANDARD_GUITAR_STRINGS[0],
  )
  const [detectedNote, setDetectedNote] = useState<ChromaticNoteInfo | null>(null)
  const [cents, setCents] = useState<number>(0)
  const [pitchStatus, setPitchStatus] = useState<TunerPitchStatus>('idle')
  const [signalLevel, setSignalLevel] = useState<number>(0)

  const targetModeRef = useRef<TunerTargetMode>(targetMode)
  targetModeRef.current = targetMode

  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const bufferRef = useRef<Float32Array<ArrayBuffer> | null>(null)
  const rafIdRef = useRef<number | null>(null)
  const freqHistoryRef = useRef<number[]>([])
  const smoothedHzRef = useRef<number | null>(null)
  const lastValidTimeRef = useRef<number>(0)
  const lastUiCommitRef = useRef<number>(0)

  const cleanupResources = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }

    if (audioCtxRef.current) {
      void audioCtxRef.current.close()
      audioCtxRef.current = null
    }

    analyserRef.current = null
    bufferRef.current = null
    freqHistoryRef.current = []
    smoothedHzRef.current = null
    lastValidTimeRef.current = 0
  }, [])

  const stop = useCallback(() => {
    cleanupResources()
    setMicStatus('idle')
    setErrorMessage(null)
    setDetectedFrequency(null)
    setDetectedNote(null)
    setCents(0)
    setPitchStatus('idle')
    setSignalLevel(0)
  }, [cleanupResources])

  const setTargetMode = useCallback((mode: TunerTargetMode) => {
    setTargetModeState(mode)
    targetModeRef.current = mode
    if (mode !== 'auto') {
      const targetStr = getStringByNumber(mode)
      setMatchedString(targetStr)
      if (smoothedHzRef.current !== null) {
        const nextCents = Math.round(
          frequencyToCents(smoothedHzRef.current, targetStr.frequency),
        )
        setCents(nextCents)
        setPitchStatus(
          Math.abs(nextCents) <= IN_TUNE_TOLERANCE_CENTS
            ? 'afinada'
            : nextCents < 0
              ? 'grave'
              : 'aguda',
        )
      }
    }
  }, [])

  const start = useCallback(async () => {
    cleanupResources()
    setErrorMessage(null)

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setMicStatus('unavailable')
      setErrorMessage(
        'Este navegador o dispositivo no soporta acceso al micrófono.',
      )
      return
    }

    setMicStatus('requesting')

    try {
      let stream: MediaStream
      try {
        // Desactivar filtros de voz para conservar la fundamental de la guitarra acústica
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        })
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      }

      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AudioCtx) {
        for (const track of stream.getTracks()) track.stop()
        setMicStatus('unavailable')
        setErrorMessage('Web Audio API no está disponible en este navegador.')
        return
      }

      const audioCtx = new AudioCtx()
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume()
      }

      const source = audioCtx.createMediaStreamSource(stream)
      const lowpass = audioCtx.createBiquadFilter()
      lowpass.type = 'lowpass'
      lowpass.frequency.setValueAtTime(1150, audioCtx.currentTime)
      lowpass.Q.setValueAtTime(0.7, audioCtx.currentTime)

      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 4096
      analyser.smoothingTimeConstant = 0.1

      source.connect(lowpass)
      lowpass.connect(analyser)

      streamRef.current = stream
      audioCtxRef.current = audioCtx
      analyserRef.current = analyser
      bufferRef.current = new Float32Array(new ArrayBuffer(analyser.fftSize * 4))
      freqHistoryRef.current = []
      smoothedHzRef.current = null
      lastValidTimeRef.current = 0
      lastUiCommitRef.current = 0

      setMicStatus('listening')

      const analyzeFrame = (nowMs: number) => {
        const currentAnalyser = analyserRef.current
        const currentBuffer = bufferRef.current
        const currentCtx = audioCtxRef.current
        if (!currentAnalyser || !currentBuffer || !currentCtx) return

        currentAnalyser.getFloatTimeDomainData(currentBuffer)
        const { frequency, rms } = detectFundamentalFrequency(
          currentBuffer,
          currentCtx.sampleRate,
        )

        // Limitar actualizaciones de estado React a ~20 fps para máxima fluidez en tablet
        const shouldCommitUi = nowMs - lastUiCommitRef.current >= 48

        if (frequency !== null) {
          lastValidTimeRef.current = nowMs
          const history = freqHistoryRef.current
          history.push(frequency)
          if (history.length > 5) history.shift()

          const medianHz = getMedian(history)
          const prevSmoothed = smoothedHzRef.current
          const nextSmoothed =
            prevSmoothed !== null && Math.abs(medianHz - prevSmoothed) < 25
              ? prevSmoothed * 0.62 + medianHz * 0.38
              : medianHz
          smoothedHzRef.current = nextSmoothed

          if (shouldCommitUi) {
            lastUiCommitRef.current = nowMs
            const target =
              targetModeRef.current === 'auto'
                ? findClosestStandardString(nextSmoothed)
                : getStringByNumber(targetModeRef.current)
            const rawCents = frequencyToCents(nextSmoothed, target.frequency)
            const roundedCents = Math.round(rawCents)
            const nextStatus: TunerPitchStatus =
              Math.abs(roundedCents) <= IN_TUNE_TOLERANCE_CENTS
                ? 'afinada'
                : roundedCents < 0
                  ? 'grave'
                  : 'aguda'

            setMatchedString(target)
            setDetectedFrequency(Number(nextSmoothed.toFixed(1)))
            setDetectedNote(frequencyToChromaticNote(nextSmoothed))
            setCents(roundedCents)
            setPitchStatus(nextStatus)
            setSignalLevel(Math.min(1, rms * 10))
          }
        } else if (shouldCommitUi) {
          lastUiCommitRef.current = nowMs
          setSignalLevel(Math.min(1, rms * 10))

          if (
            lastValidTimeRef.current > 0 &&
            nowMs - lastValidTimeRef.current > SIGNAL_HOLD_MS
          ) {
            freqHistoryRef.current = []
            smoothedHzRef.current = null
            setDetectedFrequency(null)
            setDetectedNote(null)
            setCents(0)
            setPitchStatus('idle')
          }
        }

        rafIdRef.current = window.requestAnimationFrame(analyzeFrame)
      }

      rafIdRef.current = window.requestAnimationFrame(analyzeFrame)
    } catch (err) {
      cleanupResources()
      const domError = err as DOMException | undefined
      const errName = domError?.name ?? ''

      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setMicStatus('denied')
        setErrorMessage(
          'Permiso de micrófono denegado. Habilítalo en el navegador o usa el tono de referencia.',
        )
      } else if (
        errName === 'NotFoundError' ||
        errName === 'DevicesNotFoundError' ||
        errName === 'OverconstrainedError'
      ) {
        setMicStatus('unavailable')
        setErrorMessage(
          'No se detectó un micrófono disponible en este dispositivo.',
        )
      } else {
        setMicStatus('error')
        setErrorMessage(
          'No se pudo iniciar el micrófono. Verifica que no esté ocupado por otra aplicación.',
        )
      }
    }
  }, [cleanupResources])

  const toggle = useCallback(() => {
    if (micStatus === 'listening' || micStatus === 'requesting') {
      stop()
    } else {
      void start()
    }
  }, [micStatus, start, stop])

  useEffect(() => {
    return () => {
      cleanupResources()
    }
  }, [cleanupResources])

  return {
    micStatus,
    errorMessage,
    targetMode,
    detectedFrequency,
    matchedString,
    detectedNote,
    cents,
    pitchStatus,
    signalLevel,
    isListening: micStatus === 'listening',
    start,
    stop,
    toggle,
    setTargetMode,
  }
}
