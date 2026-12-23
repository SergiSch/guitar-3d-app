import type { ChordDefinition, StringNumber } from '../types/guitar'

// Frecuencias reales de afinación estándar (E2–A2–D3–G3–B3–E4)
export const STANDARD_STRING_FREQS: Readonly<Record<StringNumber, number>> = {
  6: 82.41, // E2
  5: 110.0, // A2
  4: 146.83, // D3
  3: 196.0, // G3
  2: 246.94, // B3
  1: 329.63, // E4
}

const STRINGS_DOWN_ORDER: readonly StringNumber[] = [6, 5, 4, 3, 2, 1]
const STRINGS_UP_ORDER: readonly StringNumber[] = [1, 2, 3, 4, 5, 6]

export type StrumDirection = 'down' | 'up'

export interface AcousticStrumOptions {
  direction?: StrumDirection
  velocity?: number // 0.2 .. 1.0
  staggerMs?: number // 15 .. 22 ms por cuerda
  accent?: boolean
}

interface EngineGraph {
  ctx: AudioContext
  guitarInput: GainNode
  metronomeInput: GainNode
  masterGain: GainNode
  compressor: DynamicsCompressorNode
}

let engineGraph: EngineGraph | null = null
let masterVolumeValue = 0.85
let unlockListenersAttached = false

let activeRefTone: {
  oscPrimary: OscillatorNode
  oscHarmonic: OscillatorNode
  gain: GainNode
} | null = null

/**
 * Genera una respuesta al impulso (IR) de sala cálida y sutil de forma procedural
 * para el ConvolverNode, sin archivos externos.
 */
function createRoomImpulseResponse(
  ctx: AudioContext,
  durationSec = 1.15,
  decayRate = 3.2,
): AudioBuffer {
  const sampleRate = ctx.sampleRate
  const length = Math.floor(sampleRate * durationSec)
  const impulse = ctx.createBuffer(2, length, sampleRate)

  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let lpState = 0
    const alpha = 0.24 // Suavizado pasa-bajos para sala de madera cálida

    for (let i = 0; i < length; i++) {
      const t = i / length
      // Envolvente exponencial suave con pequeño pre-delay natural
      const envelope = i < sampleRate * 0.012 ? i / (sampleRate * 0.012) : Math.pow(1 - t, decayRate)
      const white = Math.random() * 2 - 1
      lpState = lpState + alpha * (white - lpState)
      data[i] = lpState * envelope * 0.55
    }
  }

  return impulse
}

function getEngineGraph(): EngineGraph | null {
  if (typeof window === 'undefined') return null

  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!AudioCtx) return null

  if (!engineGraph) {
    const ctx = new AudioCtx()

    // Bus de guitarra acústica -> resonancia de caja -> mezcla dry/wet (reverb) -> compresor -> master
    const guitarInput = ctx.createGain()
    guitarInput.gain.setValueAtTime(1.0, ctx.currentTime)

    // Resonancia cálida de caja acústica (~210 Hz) y atenuación de brillo áspero
    const bodyResonance = ctx.createBiquadFilter()
    bodyResonance.type = 'peaking'
    bodyResonance.frequency.setValueAtTime(215, ctx.currentTime)
    bodyResonance.Q.setValueAtTime(1.1, ctx.currentTime)
    bodyResonance.gain.setValueAtTime(2.6, ctx.currentTime)

    const highShelf = ctx.createBiquadFilter()
    highShelf.type = 'highshelf'
    highShelf.frequency.setValueAtTime(3600, ctx.currentTime)
    highShelf.gain.setValueAtTime(-2.5, ctx.currentTime)

    const dryGain = ctx.createGain()
    dryGain.gain.setValueAtTime(0.84, ctx.currentTime)

    const reverbSend = ctx.createGain()
    reverbSend.gain.setValueAtTime(0.24, ctx.currentTime)

    const convolver = ctx.createConvolver()
    convolver.buffer = createRoomImpulseResponse(ctx)

    // Compresor suave en la salida para cohesión y evitar saturación en rasgueos fuertes
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.setValueAtTime(-15, ctx.currentTime)
    compressor.knee.setValueAtTime(18, ctx.currentTime)
    compressor.ratio.setValueAtTime(3.2, ctx.currentTime)
    compressor.attack.setValueAtTime(0.008, ctx.currentTime)
    compressor.release.setValueAtTime(0.18, ctx.currentTime)

    const masterGain = ctx.createGain()
    masterGain.gain.setValueAtTime(masterVolumeValue, ctx.currentTime)

    const metronomeInput = ctx.createGain()
    metronomeInput.gain.setValueAtTime(0.65, ctx.currentTime)

    // Conexiones del bus de guitarra
    guitarInput.connect(bodyResonance)
    bodyResonance.connect(highShelf)
    highShelf.connect(dryGain)
    highShelf.connect(reverbSend)
    reverbSend.connect(convolver)

    dryGain.connect(compressor)
    convolver.connect(compressor)
    metronomeInput.connect(compressor)

    compressor.connect(masterGain)
    masterGain.connect(ctx.destination)

    engineGraph = {
      ctx,
      guitarInput,
      metronomeInput,
      masterGain,
      compressor,
    }
  }

  if (engineGraph.ctx.state === 'suspended') {
    void engineGraph.ctx.resume()
  }

  return engineGraph
}

/**
 * Reanuda/desbloquea el AudioContext tras el primer gesto táctil en tablet (iOS/Android).
 */
export function unlockAudioContext(): void {
  const graph = getEngineGraph()
  if (graph && graph.ctx.state === 'suspended') {
    void graph.ctx.resume()
  }
}

/**
 * Registra listeners pasivos de un solo uso para garantizar desbloqueo de audio en el primer toque.
 */
export function ensureTouchAudioUnlock(): void {
  if (typeof window === 'undefined' || unlockListenersAttached) return
  unlockListenersAttached = true

  const onFirstGesture = () => {
    unlockAudioContext()
    window.removeEventListener('pointerdown', onFirstGesture)
    window.removeEventListener('touchstart', onFirstGesture)
    window.removeEventListener('keydown', onFirstGesture)
  }

  window.addEventListener('pointerdown', onFirstGesture, { passive: true })
  window.addEventListener('touchstart', onFirstGesture, { passive: true })
  window.addEventListener('keydown', onFirstGesture, { passive: true })
}

export function setMasterVolume(volume: number): void {
  const clamped = Math.max(0, Math.min(1, volume))
  masterVolumeValue = clamped
  if (engineGraph) {
    engineGraph.masterGain.gain.setTargetAtTime(
      clamped,
      engineGraph.ctx.currentTime,
      0.02,
    )
  }
}

export function getMasterVolume(): number {
  return masterVolumeValue
}

function getChordStringFrequency(
  chord: ChordDefinition,
  stringNumber: StringNumber,
): number {
  const placement = chord.fingers.find((f) => f.string === stringNumber)
  const fret = placement ? placement.fret : 0
  return STANDARD_STRING_FREQS[stringNumber] * Math.pow(2, fret / 12)
}

/**
 * Sintetiza el pulso individual de una cuerda acústica (triangle + sawtooth filtrados
 * con envolvente pasa-bajos natural y pequeño ataque de púa/dedo).
 */
function pluckAcousticString(
  graph: EngineGraph,
  frequency: number,
  stringNumber: StringNumber,
  startTime: number,
  velocity: number,
  sustainMultiplier = 1,
): void {
  const { ctx, guitarInput } = graph
  const isBassString = stringNumber >= 4

  // Oscilador principal cálido (triangle) + cuerpo armónico sutil (sawtooth levemente desafinado)
  const oscTri = ctx.createOscillator()
  const oscSaw = ctx.createOscillator()
  const triGain = ctx.createGain()
  const sawGain = ctx.createGain()

  oscTri.type = 'triangle'
  oscTri.frequency.setValueAtTime(frequency, startTime)

  oscSaw.type = 'sawtooth'
  oscSaw.frequency.setValueAtTime(frequency * 1.0012, startTime)

  triGain.gain.setValueAtTime(0.76, startTime)
  sawGain.gain.setValueAtTime(isBassString ? 0.24 : 0.18, startTime)

  // Filtro pasa-bajos dinámico: brillante en el ataque y cálido en el decaimiento
  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  const attackCutoff = Math.min(
    frequency * (isBassString ? 7.2 : 6.4) * (0.7 + velocity * 0.5),
    3500,
  )
  const sustainCutoff = Math.max(frequency * (isBassString ? 2.2 : 1.9), 340)
  const decaySec = (isBassString ? 1.65 : 1.28) * sustainMultiplier

  lowpass.frequency.setValueAtTime(attackCutoff, startTime)
  lowpass.frequency.exponentialRampToValueAtTime(
    sustainCutoff,
    startTime + decaySec * 0.65,
  )
  lowpass.Q.setValueAtTime(isBassString ? 1.15 : 0.85, startTime)

  // Envolvente de amplitud acústica natural
  const ampEnv = ctx.createGain()
  const peakGain = (isBassString ? 0.22 : 0.165) * velocity
  ampEnv.gain.setValueAtTime(0.0001, startTime)
  ampEnv.gain.linearRampToValueAtTime(peakGain, startTime + 0.006)
  ampEnv.gain.exponentialRampToValueAtTime(peakGain * 0.42, startTime + 0.18)
  ampEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + decaySec)

  oscTri.connect(triGain)
  oscSaw.connect(sawGain)
  triGain.connect(lowpass)
  sawGain.connect(lowpass)
  lowpass.connect(ampEnv)
  ampEnv.connect(guitarInput)

  oscTri.start(startTime)
  oscSaw.start(startTime)
  oscTri.stop(startTime + decaySec + 0.06)
  oscSaw.stop(startTime + decaySec + 0.06)
}

/**
 * Rasgueo escalonado realista:
 * - Hacia abajo (↓): de 6ª a 1ª (~16–22 ms por cuerda).
 * - Hacia arriba (↑): de 1ª a 6ª (~15–20 ms por cuerda), omitiendo siempre las cuerdas muteadas ("X").
 */
export function playAcousticStrum(
  chord: ChordDefinition,
  options: AcousticStrumOptions = {},
): void {
  const graph = getEngineGraph()
  if (!graph) return

  const direction = options.direction ?? 'down'
  const baseVelocity = Math.max(0.2, Math.min(1.0, options.velocity ?? 0.85))
  const defaultStagger = direction === 'down' ? 19 : 16
  const staggerSec = (options.staggerMs ?? defaultStagger) / 1000

  const order = direction === 'down' ? STRINGS_DOWN_ORDER : STRINGS_UP_ORDER
  const soundingStrings = order.filter(
    (str) => !chord.mutedStrings.includes(str),
  )

  if (soundingStrings.length === 0) return

  const now = graph.ctx.currentTime + 0.004

  soundingStrings.forEach((str, idx) => {
    const freq = getChordStringFrequency(chord, str)
    // Ligera variación orgánica por cuerda: en subidas (↑) las agudas suenan algo más presentes
    const positionWeight =
      direction === 'up'
        ? 1.0 - idx * 0.075
        : 0.94 + (idx / Math.max(1, soundingStrings.length - 1)) * 0.08
    const stringVelocity = Math.max(
      0.18,
      Math.min(1.0, baseVelocity * positionWeight),
    )

    const jitter = (idx % 2 === 0 ? 0.001 : -0.0008)
    const startTime = Math.max(now, now + idx * staggerSec + jitter)
    pluckAcousticString(graph, freq, str, startTime, stringVelocity, 1.0)
  })
}

/**
 * Toca el "bajo tónica" (cuerda más grave no muteada del acorde) con resonancia cálida,
 * ideal para el primer pulso del estilo Balada antes del rasgueo abierto.
 */
export function playBassRootPluck(
  chord: ChordDefinition,
  velocity = 0.95,
): void {
  const graph = getEngineGraph()
  if (!graph) return

  const bassString = STRINGS_DOWN_ORDER.find(
    (str) => !chord.mutedStrings.includes(str),
  )
  if (!bassString) return

  const now = graph.ctx.currentTime + 0.004
  const clampedVel = Math.max(0.3, Math.min(1.0, velocity))
  const rootFreq = getChordStringFrequency(chord, bassString)

  // Nota principal de bajo tónica con sustain más largo y cálido
  pluckAcousticString(graph, rootFreq, bassString, now, clampedVel * 1.15, 1.3)

  // Sutil resonancia simpática de la siguiente cuerda grave (como en un golpe de pulgar real)
  const nextString = STRINGS_DOWN_ORDER.find(
    (str) => str < bassString && !chord.mutedStrings.includes(str),
  )
  if (nextString) {
    const nextFreq = getChordStringFrequency(chord, nextString)
    pluckAcousticString(
      graph,
      nextFreq,
      nextString,
      now + 0.014,
      clampedVel * 0.34,
      0.95,
    )
  }
}

/**
 * Clic suave de metrónomo de madera (acentuado en tiempo 1, discreto para no opacar la guitarra).
 */
export function playMetronomeClick(beatNumber: number): void {
  const graph = getEngineGraph()
  if (!graph) return

  const { ctx, metronomeInput } = graph
  const now = ctx.currentTime
  const isAccent = beatNumber === 1

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'triangle'
  osc.frequency.setValueAtTime(isAccent ? 980 : 720, now)
  osc.frequency.exponentialRampToValueAtTime(isAccent ? 500 : 410, now + 0.03)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(isAccent ? 0.11 : 0.055, now + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04)

  osc.connect(gain)
  gain.connect(metronomeInput)

  osc.start(now)
  osc.stop(now + 0.045)
}

/**
 * Detiene el tono de referencia con fade-out suave sin chasquidos.
 */
export function stopReferenceTone(): void {
  if (!activeRefTone) return
  const ctx = engineGraph?.ctx ?? null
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
      // Ya detenido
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
 * Tono de referencia continuo suave para afinar de oído sin micrófono.
 */
export function startReferenceTone(frequency: number): void {
  const graph = getEngineGraph()
  if (!graph) return

  stopReferenceTone()

  const { ctx, masterGain } = graph
  const now = ctx.currentTime
  const oscPrimary = ctx.createOscillator()
  const oscHarmonic = ctx.createOscillator()
  const harmonicGain = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  const toneGain = ctx.createGain()

  oscPrimary.type = 'sine'
  oscPrimary.frequency.setValueAtTime(frequency, now)

  oscHarmonic.type = 'triangle'
  oscHarmonic.frequency.setValueAtTime(frequency * 2, now)
  harmonicGain.gain.setValueAtTime(0.14, now)

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(frequency * 4.5, 2200), now)

  toneGain.gain.setValueAtTime(0.0001, now)
  toneGain.gain.linearRampToValueAtTime(0.18, now + 0.045)

  oscPrimary.connect(filter)
  oscHarmonic.connect(harmonicGain)
  harmonicGain.connect(filter)
  filter.connect(toneGain)
  toneGain.connect(masterGain)

  oscPrimary.start(now)
  oscHarmonic.start(now)

  activeRefTone = {
    oscPrimary,
    oscHarmonic,
    gain: toneGain,
  }
}
