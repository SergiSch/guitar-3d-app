import type { ChordDefinition, StringNumber } from '../types/guitar'

// Frecuencias base de guitarra acústica en afinación estándar (Hz)
const OPEN_STRING_FREQ: Readonly<Record<StringNumber, number>> = {
  6: 82.41, // E2
  5: 110.0, // A2
  4: 146.83, // D3
  3: 196.0, // G3
  2: 246.94, // B3
  1: 329.63, // E4
}

const STRUM_ORDER: readonly StringNumber[] = [6, 5, 4, 3, 2, 1]

let sharedAudioContext: AudioContext | null = null
let activeRefTone: {
  oscPrimary: OscillatorNode
  oscHarmonic: OscillatorNode
  gain: GainNode
} | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!AudioCtx) return null

  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx()
  }
  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume()
  }
  return sharedAudioContext
}

/**
 * Desbloquea el AudioContext en navegadores móviles/tablet tras un gesto táctil.
 */
export function unlockAudioContext(): void {
  getAudioContext()
}

/**
 * Sintetiza un clic suave de metrónomo (acentuado en el tiempo 1 del compás).
 */
export function playMetronomeClick(beatNumber: number): void {
  const ctx = getAudioContext()
  if (!ctx) return

  const now = ctx.currentTime
  const isAccent = beatNumber === 1

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'triangle'
  osc.frequency.setValueAtTime(isAccent ? 1040 : 760, now)
  osc.frequency.exponentialRampToValueAtTime(isAccent ? 520 : 420, now + 0.035)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(isAccent ? 0.14 : 0.075, now + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + 0.05)
}

/**
 * Sintetiza un rasgueo acústico suave del acorde activo sin archivos externos.
 */
export function playChordStrum(chord: ChordDefinition): void {
  const ctx = getAudioContext()
  if (!ctx) return

  const now = ctx.currentTime
  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(0.24, now)
  masterGain.connect(ctx.destination)

  let strumStep = 0

  for (const str of STRUM_ORDER) {
    if (chord.mutedStrings.includes(str)) continue

    const fingerPlacement = chord.fingers.find((f) => f.string === str)
    const fret = fingerPlacement ? fingerPlacement.fret : 0
    const freq = OPEN_STRING_FREQ[str] * Math.pow(2, fret / 12)

    const startTime = now + strumStep * 0.022
    strumStep += 1

    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const noteGain = ctx.createGain()

    // Onda triangular filtrada para simular calidez de cuerda acústica
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, startTime)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(Math.min(freq * 6, 2600), startTime)
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 1.8, 380),
      startTime + 0.85,
    )
    filter.Q.setValueAtTime(0.9, startTime)

    noteGain.gain.setValueAtTime(0.0001, startTime)
    noteGain.gain.linearRampToValueAtTime(0.18, startTime + 0.008)
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 1.05)

    osc.connect(filter)
    filter.connect(noteGain)
    noteGain.connect(masterGain)

    osc.start(startTime)
    osc.stop(startTime + 1.1)
  }
}

/**
 * Detiene el tono de referencia si está sonando, con fade-out suave sin chasquidos.
 */
export function stopReferenceTone(): void {
  if (!activeRefTone) return
  const ctx = sharedAudioContext
  const { oscPrimary, oscHarmonic, gain } = activeRefTone
  activeRefTone = null

  if (ctx) {
    const now = ctx.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
    try {
      oscPrimary.stop(now + 0.08)
      oscHarmonic.stop(now + 0.08)
    } catch {
      // El oscilador ya fue detenido
    }
  } else {
    try {
      oscPrimary.stop()
      oscHarmonic.stop()
    } catch {
      // Ignorar
    }
  }
}

/**
 * Reproduce un tono de referencia continuo y suave (senoidal + armónico triangular tenue)
 * para afinar de oído sin micrófono ni archivos externos.
 */
export function startReferenceTone(frequency: number): void {
  const ctx = getAudioContext()
  if (!ctx) return

  stopReferenceTone()

  const now = ctx.currentTime
  const oscPrimary = ctx.createOscillator()
  const oscHarmonic = ctx.createOscillator()
  const harmonicGain = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  const masterGain = ctx.createGain()

  oscPrimary.type = 'sine'
  oscPrimary.frequency.setValueAtTime(frequency, now)

  oscHarmonic.type = 'triangle'
  oscHarmonic.frequency.setValueAtTime(frequency * 2, now)
  harmonicGain.gain.setValueAtTime(0.14, now)

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(frequency * 4.5, 2200), now)

  masterGain.gain.setValueAtTime(0.0001, now)
  masterGain.gain.linearRampToValueAtTime(0.16, now + 0.045)

  oscPrimary.connect(filter)
  oscHarmonic.connect(harmonicGain)
  harmonicGain.connect(filter)
  filter.connect(masterGain)
  masterGain.connect(ctx.destination)

  oscPrimary.start(now)
  oscHarmonic.start(now)

  activeRefTone = {
    oscPrimary,
    oscHarmonic,
    gain: masterGain,
  }
}
