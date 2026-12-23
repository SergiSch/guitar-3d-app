import { useEffect, useRef, useState } from 'react'
import { CHORD_LIST, CHORDS, PLAYBACK_SPEEDS } from '../data/chords'
import type { ChordId, PlaybackSpeed } from '../types/guitar'
import {
  playChordStrum,
  playMetronomeClick,
  unlockAudioContext,
} from '../utils/audioSynth'
import { ChordDiagram2D } from './ChordDiagram2D'

export interface ABDrillViewProps {
  isMuted: boolean
  onRecordSwitch: (chordId: ChordId) => void
  onPracticeTick: (seconds: number, chordId: ChordId) => void
  onOpenInStudio: (chordA: ChordId, chordB: ChordId, speed: PlaybackSpeed) => void
}

const BEATS_PER_TURN = 4

export function ABDrillView({
  isMuted,
  onRecordSwitch,
  onPracticeTick,
  onOpenInStudio,
}: ABDrillViewProps) {
  const [chordA, setChordA] = useState<ChordId>('Em')
  const [chordB, setChordB] = useState<ChordId>('D')
  const [bpm, setBpm] = useState<number>(60)
  const [isRunning, setIsRunning] = useState<boolean>(false)
  const [activeSlot, setActiveSlot] = useState<'A' | 'B'>('A')
  const [beatIndex, setBeatIndex] = useState<number>(0) // 0 = idle, 1..4 = beats
  const [completedSwitches, setCompletedSwitches] = useState<number>(0)

  const activeSlotRef = useRef<'A' | 'B'>(activeSlot)
  const beatRef = useRef<number>(beatIndex)
  const chordARef = useRef<ChordId>(chordA)
  const chordBRef = useRef<ChordId>(chordB)
  const isMutedRef = useRef<boolean>(isMuted)
  const onRecordSwitchRef = useRef(onRecordSwitch)
  const onPracticeTickRef = useRef(onPracticeTick)

  activeSlotRef.current = activeSlot
  beatRef.current = beatIndex
  chordARef.current = chordA
  chordBRef.current = chordB
  isMutedRef.current = isMuted
  onRecordSwitchRef.current = onRecordSwitch
  onPracticeTickRef.current = onPracticeTick

  // Motor de cuenta atrás y cambio en bucle A <-> B
  useEffect(() => {
    if (!isRunning) return

    const beatDurationMs = Math.round(60_000 / bpm)

    const timerId = window.setInterval(() => {
      const nextBeat =
        beatRef.current >= BEATS_PER_TURN ? 1 : beatRef.current + 1
      beatRef.current = nextBeat
      setBeatIndex(nextBeat)

      if (nextBeat === 1) {
        const nextSlot: 'A' | 'B' = activeSlotRef.current === 'A' ? 'B' : 'A'
        activeSlotRef.current = nextSlot
        setActiveSlot(nextSlot)

        const targetChordId =
          nextSlot === 'A' ? chordARef.current : chordBRef.current
        setCompletedSwitches((count) => count + 1)
        onRecordSwitchRef.current(targetChordId)

        if (!isMutedRef.current) {
          playMetronomeClick(1)
          playChordStrum(CHORDS[targetChordId])
        }
      } else if (!isMutedRef.current) {
        playMetronomeClick(nextBeat)
      }
    }, beatDurationMs)

    return () => window.clearInterval(timerId)
  }, [isRunning, bpm])

  // Acumular segundos de práctica mientras corre el entreno A/B
  useEffect(() => {
    if (!isRunning) return
    const tickId = window.setInterval(() => {
      const currentId =
        activeSlotRef.current === 'A' ? chordARef.current : chordBRef.current
      onPracticeTickRef.current(5, currentId)
    }, 5000)
    return () => window.clearInterval(tickId)
  }, [isRunning])

  const handleToggleRun = () => {
    unlockAudioContext()
    const nextRun = !isRunning
    setIsRunning(nextRun)

    if (nextRun) {
      const startBeat = beatRef.current === 0 ? 1 : beatRef.current
      beatRef.current = startBeat
      setBeatIndex(startBeat)
      const currentId =
        activeSlotRef.current === 'A' ? chordARef.current : chordBRef.current
      if (!isMutedRef.current) {
        playMetronomeClick(startBeat)
        if (startBeat === 1) {
          playChordStrum(CHORDS[currentId])
        }
      }
    }
  }

  const handleReset = () => {
    setIsRunning(false)
    beatRef.current = 0
    activeSlotRef.current = 'A'
    setBeatIndex(0)
    setActiveSlot('A')
    setCompletedSwitches(0)
  }

  const handleSwapChords = () => {
    const prevA = chordA
    setChordA(chordB)
    setChordB(prevA)
  }

  const handleSelectSpeedPreset = (speed: PlaybackSpeed) => {
    setBpm(Math.round(80 * speed))
  }

  const nearestSpeed: PlaybackSpeed =
    bpm <= 50 ? 0.5 : bpm <= 70 ? 0.75 : 1

  const beatsRemaining =
    beatIndex === 0 ? BEATS_PER_TURN : BEATS_PER_TURN - beatIndex + 1

  const activeChordObj = activeSlot === 'A' ? CHORDS[chordA] : CHORDS[chordB]
  const upcomingChordObj = activeSlot === 'A' ? CHORDS[chordB] : CHORDS[chordA]

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-3.5 overflow-y-auto px-3 py-2 sm:px-5">
      <div className="grid flex-1 grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Columna izquierda: Acorde A <-> Acorde B con cajas 2D sincronizadas */}
        <section className="flex flex-col justify-between gap-3 rounded-[28px] border border-white/12 bg-zinc-900/65 p-4 shadow-xl backdrop-blur-2xl sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold tracking-wide text-zinc-400 uppercase">
                Bucle de Transición
              </p>
              <h2 className="text-lg font-black tracking-tight text-white">
                Entreno A / B
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSwapChords}
                className="flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 text-xs font-bold text-zinc-100 transition-colors hover:bg-white/15 active:scale-95"
              >
                <span>⇄</span>
                <span>Intercambiar</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenInStudio(chordA, chordB, nearestSpeed)}
                className="flex min-h-[38px] items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3.5 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-500/25 active:scale-95"
              >
                <span>Ver en 3D →</span>
              </button>
            </div>
          </div>

          {/* Selectores táctiles para Acorde A y Acorde B */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Tarjeta Acorde A */}
            <div
              className={`flex flex-col items-center gap-2.5 rounded-3xl border p-3.5 transition-all ${
                activeSlot === 'A'
                  ? 'border-emerald-400/75 bg-emerald-500/12 shadow-[0_0_28px_rgba(52,211,153,0.16)]'
                  : 'border-white/10 bg-black/35'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-200">
                  ACORDE A
                </span>
                <span
                  className={`text-xs font-bold ${
                    activeSlot === 'A' ? 'text-emerald-300' : 'text-zinc-500'
                  }`}
                >
                  {activeSlot === 'A' ? 'Activo ahora' : 'Siguiente'}
                </span>
              </div>

              <div className="grid w-full grid-cols-6 gap-1">
                {CHORD_LIST.map((item) => (
                  <button
                    key={`slotA-${item.id}`}
                    type="button"
                    onClick={() => setChordA(item.id)}
                    aria-pressed={chordA === item.id}
                    className={`flex min-h-[36px] items-center justify-center rounded-xl text-xs font-extrabold transition-all active:scale-95 ${
                      chordA === item.id
                        ? 'bg-white text-zinc-950'
                        : 'bg-white/6 text-zinc-300 hover:bg-white/14'
                    }`}
                  >
                    {item.id}
                  </button>
                ))}
              </div>

              <ChordDiagram2D chord={CHORDS[chordA]} showLegend={false} />
            </div>

            {/* Tarjeta Acorde B */}
            <div
              className={`flex flex-col items-center gap-2.5 rounded-3xl border p-3.5 transition-all ${
                activeSlot === 'B'
                  ? 'border-emerald-400/75 bg-emerald-500/12 shadow-[0_0_28px_rgba(52,211,153,0.16)]'
                  : 'border-white/10 bg-black/35'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 text-[11px] font-extrabold text-zinc-200">
                  ACORDE B
                </span>
                <span
                  className={`text-xs font-bold ${
                    activeSlot === 'B' ? 'text-emerald-300' : 'text-zinc-500'
                  }`}
                >
                  {activeSlot === 'B' ? 'Activo ahora' : 'Siguiente'}
                </span>
              </div>

              <div className="grid w-full grid-cols-6 gap-1">
                {CHORD_LIST.map((item) => (
                  <button
                    key={`slotB-${item.id}`}
                    type="button"
                    onClick={() => setChordB(item.id)}
                    aria-pressed={chordB === item.id}
                    className={`flex min-h-[36px] items-center justify-center rounded-xl text-xs font-extrabold transition-all active:scale-95 ${
                      chordB === item.id
                        ? 'bg-white text-zinc-950'
                        : 'bg-white/6 text-zinc-300 hover:bg-white/14'
                    }`}
                  >
                    {item.id}
                  </button>
                ))}
              </div>

              <ChordDiagram2D chord={CHORDS[chordB]} showLegend={false} />
            </div>
          </div>
        </section>

        {/* Columna derecha: Cuenta atrás visual, BPM/velocidad y contador de cambios */}
        <section className="flex flex-col justify-between gap-3.5 rounded-[28px] border border-white/12 bg-zinc-900/65 p-5 shadow-xl backdrop-blur-2xl lg:col-span-5">
          {/* Cuenta atrás visual de compás */}
          <div className="rounded-3xl border border-white/10 bg-black/40 p-4 text-center">
            <p className="text-xs font-bold tracking-wide text-zinc-400 uppercase">
              Cuenta Atrás para Cambiar a{' '}
              <span className="text-amber-300">{upcomingChordObj.id}</span>
            </p>

            <div className="my-3 flex items-center justify-center gap-4">
              <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full border-4 border-emerald-400/70 bg-emerald-500/12 shadow-[0_0_28px_rgba(52,211,153,0.2)]">
                <span className="text-4xl font-black text-white tabular-nums">
                  {isRunning ? beatsRemaining : '4'}
                </span>
                <span className="text-[10px] font-bold text-emerald-300 uppercase">
                  {beatsRemaining === 1 && isRunning ? '¡Cambia!' : 'pulsos'}
                </span>
              </div>

              <div className="text-left">
                <p className="text-xs text-zinc-400">Tocando ahora</p>
                <p className="text-3xl font-black text-white">
                  {activeChordObj.id}
                </p>
                <p className="text-xs font-medium text-zinc-400">
                  {activeChordObj.name}
                </p>
              </div>
            </div>

            {/* 4 barras de pulso visual */}
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((beat) => {
                const isCurrent = isRunning && beatIndex === beat
                const isLastBeat = beat === 4
                return (
                  <div
                    key={beat}
                    className={`flex h-9 items-center justify-center rounded-xl text-sm font-black transition-all duration-100 ${
                      isCurrent
                        ? isLastBeat
                          ? 'scale-105 bg-amber-400 text-zinc-950 shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                          : 'scale-105 bg-emerald-400 text-zinc-950 shadow-[0_0_16px_rgba(52,211,153,0.75)]'
                        : 'border border-white/10 bg-white/5 text-zinc-500'
                    }`}
                  >
                    {beat}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Control de BPM / Velocidad */}
          <div className="rounded-3xl border border-white/10 bg-black/40 p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wide text-zinc-400 uppercase">
                Tempo / Velocidad
              </span>
              <span className="text-lg font-black text-white tabular-nums">
                {bpm} BPM
              </span>
            </div>

            <div className="mb-2.5 grid grid-cols-3 gap-1.5">
              {PLAYBACK_SPEEDS.map((speedOption) => {
                const presetBpm = Math.round(80 * speedOption)
                const isSelected = bpm === presetBpm
                return (
                  <button
                    key={speedOption}
                    type="button"
                    onClick={() => handleSelectSpeedPreset(speedOption)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[42px] items-center justify-center rounded-2xl text-xs font-extrabold transition-all active:scale-95 ${
                      isSelected
                        ? 'bg-white text-zinc-950'
                        : 'border border-white/10 bg-white/6 text-zinc-200 hover:bg-white/14'
                    }`}
                  >
                    {speedOption}x ({presetBpm})
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBpm((v) => Math.max(40, v - 5))}
                className="flex h-11 flex-1 items-center justify-center rounded-2xl border border-white/12 bg-white/6 text-sm font-black text-white hover:bg-white/14 active:scale-95"
              >
                −5 BPM
              </button>
              <button
                type="button"
                onClick={() => setBpm((v) => Math.min(120, v + 5))}
                className="flex h-11 flex-1 items-center justify-center rounded-2xl border border-white/12 bg-white/6 text-sm font-black text-white hover:bg-white/14 active:scale-95"
              >
                +5 BPM
              </button>
            </div>
          </div>

          {/* Contador de cambios completados + botones táctiles grandes */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/40 px-4 py-3">
              <span className="text-xs font-bold text-zinc-400 uppercase">
                Cambios completados
              </span>
              <span className="text-2xl font-black text-emerald-300 tabular-nums">
                {completedSwitches}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleToggleRun}
                aria-pressed={isRunning}
                className={`col-span-2 flex h-14 items-center justify-center gap-2 rounded-2xl text-base font-extrabold transition-all active:scale-95 ${
                  isRunning
                    ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                    : 'bg-emerald-400 text-zinc-950 hover:bg-emerald-300'
                }`}
              >
                <span>{isRunning ? 'Pausar Entreno' : 'Iniciar Bucle A/B'}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="flex h-14 items-center justify-center rounded-2xl border border-white/15 bg-white/8 text-sm font-bold text-zinc-100 hover:bg-white/15 active:scale-95"
              >
                Reiniciar
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default ABDrillView
