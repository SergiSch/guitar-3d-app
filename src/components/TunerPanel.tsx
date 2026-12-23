import { useEffect, useMemo, useState } from 'react'
import {
  frequencyToChromaticNote,
  STANDARD_GUITAR_STRINGS,
  type StandardStringInfo,
  useGuitarTuner,
} from '../hooks/useGuitarTuner'
import type { ChordDefinition, StringNumber } from '../types/guitar'
import {
  startReferenceTone,
  stopReferenceTone,
  unlockAudioContext,
} from '../utils/audioSynth'

export interface TunerPanelProps {
  isOpen: boolean
  activeChord: ChordDefinition
  onClose: () => void
  onMicActivate?: () => void
}

interface ChordNoteBadge {
  stringNumber: StringNumber
  note: string
  pitchClass: string
  frequency: number
}

function getChordSoundingNotes(chord: ChordDefinition): ChordNoteBadge[] {
  const notes: ChordNoteBadge[] = []
  for (const str of STANDARD_GUITAR_STRINGS) {
    if (chord.mutedStrings.includes(str.stringNumber)) continue
    const finger = chord.fingers.find((f) => f.string === str.stringNumber)
    const fret = finger ? finger.fret : 0
    const freq = str.frequency * Math.pow(2, fret / 12)
    const chromatic = frequencyToChromaticNote(freq)
    notes.push({
      stringNumber: str.stringNumber,
      note: chromatic.note,
      pitchClass: chromatic.pitchClass,
      frequency: freq,
    })
  }
  return notes
}

export function TunerPanel({
  isOpen,
  activeChord,
  onClose,
  onMicActivate,
}: TunerPanelProps) {
  const tuner = useGuitarTuner()
  const [isRefTonePlaying, setIsRefTonePlaying] = useState<boolean>(false)
  const [refToneString, setRefToneString] = useState<StandardStringInfo>(
    STANDARD_GUITAR_STRINGS[0],
  )

  const chordNotes = useMemo(
    () => getChordSoundingNotes(activeChord),
    [activeChord],
  )

  // Cuerda activa para el tono de referencia: la seleccionada manualmente o la detectada/E2
  const currentRefTarget = useMemo<StandardStringInfo>(() => {
    if (tuner.targetMode !== 'auto') {
      return (
        STANDARD_GUITAR_STRINGS.find(
          (s) => s.stringNumber === tuner.targetMode,
        ) ?? STANDARD_GUITAR_STRINGS[0]
      )
    }
    return tuner.matchedString
  }, [tuner.targetMode, tuner.matchedString])

  // Liberar micrófono y tono de referencia al cerrar el panel
  useEffect(() => {
    if (!isOpen) {
      tuner.stop()
      stopReferenceTone()
      setIsRefTonePlaying(false)
    }
  }, [isOpen, tuner.stop])

  // Limpieza al desmontar el componente
  useEffect(() => {
    return () => {
      stopReferenceTone()
    }
  }, [])

  // Cerrar con tecla Escape en laptop
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleToggleMic = () => {
    if (!tuner.isListening && tuner.micStatus !== 'requesting') {
      // Silenciar tono de referencia y pausar progresión para evitar acoplamiento
      stopReferenceTone()
      setIsRefTonePlaying(false)
      onMicActivate?.()
    }
    tuner.toggle()
  }

  const handleSelectTarget = (mode: 'auto' | StringNumber) => {
    tuner.setTargetMode(mode)
    if (mode !== 'auto') {
      const targetStr = STANDARD_GUITAR_STRINGS.find(
        (s) => s.stringNumber === mode,
      )
      if (targetStr) {
        setRefToneString(targetStr)
        if (isRefTonePlaying) {
          startReferenceTone(targetStr.frequency)
        }
      }
    }
  }

  const handleToggleRefTone = () => {
    unlockAudioContext()
    if (isRefTonePlaying) {
      stopReferenceTone()
      setIsRefTonePlaying(false)
    } else {
      // Si el micrófono está escuchando, pausarlo brevemente para escuchar el tono limpio
      if (tuner.isListening) {
        tuner.stop()
      }
      const target = currentRefTarget
      setRefToneString(target)
      startReferenceTone(target.frequency)
      setIsRefTonePlaying(true)
    }
  }

  const handleClose = () => {
    tuner.stop()
    stopReferenceTone()
    setIsRefTonePlaying(false)
    onClose()
  }

  // Posición normalizada de la aguja en la escala [-50, +50] cents -> [0%, 100%]
  const clampedCents = Math.max(-50, Math.min(50, tuner.cents))
  const needlePercent =
    tuner.pitchStatus === 'idle' ? 50 : 50 + (clampedCents / 50) * 46

  const statusMeta =
    tuner.pitchStatus === 'afinada'
      ? {
          label: 'Afinada',
          hint: 'Tolerancia ±5 cents alcanzada',
          pillClass:
            'border-emerald-400/80 bg-emerald-500/20 text-emerald-200',
          needleClass:
            'bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.9)]',
          valueClass: 'text-emerald-300',
        }
      : tuner.pitchStatus === 'grave'
        ? {
            label: 'Grave · Sube tensión',
            hint: 'Aprieta ligeramente la clavija',
            pillClass: 'border-amber-400/80 bg-amber-500/20 text-amber-200',
            needleClass: 'bg-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.75)]',
            valueClass: 'text-amber-300',
          }
        : tuner.pitchStatus === 'aguda'
          ? {
              label: 'Aguda · Baja tensión',
              hint: 'Afloja ligeramente la clavija',
              pillClass: 'border-rose-400/80 bg-rose-500/20 text-rose-200',
              needleClass: 'bg-rose-400 shadow-[0_0_14px_rgba(251,113,133,0.75)]',
              valueClass: 'text-rose-300',
            }
          : {
              label: tuner.isListening
                ? 'Toca una cuerda...'
                : 'Micrófono inactivo',
              hint: tuner.isListening
                ? 'Deja sonar una cuerda clara cerca del micrófono'
                : 'Activa el micrófono o usa el tono de referencia',
              pillClass: 'border-zinc-700 bg-zinc-900 text-zinc-300',
              needleClass: 'bg-zinc-500',
              valueClass: 'text-zinc-200',
            }

  const formattedCents =
    tuner.pitchStatus === 'idle'
      ? '—'
      : `${tuner.cents > 0 ? '+' : ''}${tuner.cents} cents`

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Afinador cromático y verificador de cuerdas"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose()
      }}
    >
      <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col gap-3 overflow-y-auto rounded-3xl border border-zinc-700/90 bg-zinc-950 p-4 text-zinc-50 shadow-2xl sm:gap-4 sm:p-5">
        {/* Cabecera del panel */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-white sm:text-lg">
                Afinador y Verificador de Notas
              </h2>
              <p className="text-xs text-zinc-400">
                Detección en tiempo real (75–360 Hz) · Afinación estándar E2–E4
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Botón principal Activar / Detener micrófono */}
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={tuner.micStatus === 'requesting'}
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 disabled:opacity-60 ${
                tuner.isListening
                  ? 'border-rose-500/70 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                  : 'border-emerald-400/70 bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  tuner.isListening
                    ? 'animate-pulse bg-rose-400'
                    : tuner.micStatus === 'requesting'
                      ? 'animate-pulse bg-amber-300'
                      : 'bg-zinc-950'
                }`}
                aria-hidden="true"
              />
              <span>
                {tuner.micStatus === 'requesting'
                  ? 'Solicitando permiso...'
                  : tuner.isListening
                    ? 'Detener micrófono'
                    : 'Activar micrófono'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Cerrar afinador"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-300 transition-colors hover:border-zinc-500 hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Banner limpio de error / permiso denegado / micrófono no disponible */}
        {tuner.errorMessage && (
          <div
            role="alert"
            className="flex items-center gap-3 rounded-2xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-200 sm:text-sm"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0 text-amber-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>{tuner.errorMessage}</span>
          </div>
        )}

        {/* Indicador grande principal: Cuerda, Hz, Nota cromática y Barra/Aguja */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Lectura principal de cuerda */}
            <div className="flex items-center gap-4">
              <div
                className={`flex h-20 w-24 flex-col items-center justify-center rounded-2xl border-2 transition-colors ${
                  tuner.pitchStatus === 'afinada'
                    ? 'border-emerald-400 bg-emerald-500/15'
                    : 'border-zinc-700 bg-zinc-950'
                }`}
              >
                <span className="text-[11px] font-bold tracking-wide text-zinc-400 uppercase">
                  {tuner.matchedString.stringNumber}ª cuerda
                </span>
                <span
                  className={`text-3xl font-black tracking-tight ${statusMeta.valueClass}`}
                >
                  {tuner.matchedString.note}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-bold ${statusMeta.pillClass}`}
                  >
                    {statusMeta.label}
                  </span>
                  {tuner.detectedNote && (
                    <span className="inline-flex items-center rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-bold text-zinc-200">
                      Nota detectada: {tuner.detectedNote.note}
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400">{statusMeta.hint}</p>
              </div>
            </div>

            {/* Frecuencia en Hz y desviación en cents */}
            <div className="flex items-center gap-4 text-right tabular-nums">
              <div>
                <p className="text-[11px] font-semibold text-zinc-500 uppercase">
                  Frecuencia
                </p>
                <p className="text-2xl font-extrabold text-zinc-50 sm:text-3xl">
                  {tuner.detectedFrequency !== null
                    ? `${tuner.detectedFrequency.toFixed(1)} Hz`
                    : '— Hz'}
                </p>
                <p className="text-xs text-zinc-400">
                  Objetivo: {tuner.matchedString.frequency.toFixed(1)} Hz
                </p>
              </div>
              <div className="h-12 w-px bg-zinc-800" aria-hidden="true" />
              <div className="min-w-[84px]">
                <p className="text-[11px] font-semibold text-zinc-500 uppercase">
                  Desviación
                </p>
                <p
                  className={`text-xl font-extrabold sm:text-2xl ${statusMeta.valueClass}`}
                >
                  {formattedCents}
                </p>
                <p className="text-xs text-zinc-400">±5 cents OK</p>
              </div>
            </div>
          </div>

          {/* Barra/Aguja visual de afinación (-50 a +50 cents) */}
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-zinc-500">
              <span>♭ -50 (Grave)</span>
              <span>-25</span>
              <span className="text-emerald-400">0 · Afinada</span>
              <span>+25</span>
              <span>+50 (Aguda) ♯</span>
            </div>

            <div className="relative h-9 w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
              {/* Zona central verde de tolerancia (±5 cents) */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-1/2 w-[10%] -translate-x-1/2 border-x border-emerald-500/40 bg-emerald-500/15"
              />
              {/* Línea central exacta (0 cents) */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-emerald-400/70"
              />
              {/* Marcas de referencia -25 y +25 */}
              <div
                aria-hidden="true"
                className="absolute inset-y-2 left-[27%] w-px bg-zinc-800"
              />
              <div
                aria-hidden="true"
                className="absolute inset-y-2 left-[73%] w-px bg-zinc-800"
              />

              {/* Aguja deslizante */}
              <div
                aria-hidden="true"
                className={`absolute top-1 bottom-1 w-3 -translate-x-1/2 rounded-full transition-all duration-75 ${statusMeta.needleClass}`}
                style={{ left: `${needlePercent}%` }}
              />
            </div>

            {/* Nivel de entrada del micrófono */}
            <div className="mt-2.5 flex items-center gap-2.5">
              <span className="text-[11px] font-semibold text-zinc-500">
                Nivel mic
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${
                    tuner.isListening ? 'bg-emerald-400/80' : 'bg-zinc-700'
                  }`}
                  style={{
                    width: `${Math.round(tuner.signalLevel * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Selector de cuerda objetivo (Auto / E2–E4) + Tono de referencia */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="group"
            aria-label="Seleccionar cuerda objetivo"
            className="flex flex-1 flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => handleSelectTarget('auto')}
              aria-pressed={tuner.targetMode === 'auto'}
              className={`flex min-h-[48px] min-w-[66px] flex-col items-center justify-center rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 ${
                tuner.targetMode === 'auto'
                  ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white'
              }`}
            >
              <span className="text-sm">Auto</span>
              <span className="text-[10px] opacity-75">6 cuerdas</span>
            </button>

            {STANDARD_GUITAR_STRINGS.map((str) => {
              const isSelected = tuner.targetMode === str.stringNumber
              const isAutoMatched =
                tuner.targetMode === 'auto' &&
                tuner.detectedFrequency !== null &&
                tuner.matchedString.stringNumber === str.stringNumber

              return (
                <button
                  key={str.stringNumber}
                  type="button"
                  onClick={() => handleSelectTarget(str.stringNumber)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[48px] min-w-[68px] flex-1 flex-col items-center justify-center rounded-xl border px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 ${
                    isSelected
                      ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                      : isAutoMatched
                        ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800'
                  }`}
                >
                  <span className="text-sm font-extrabold">
                    {str.stringNumber}ª {str.note}
                  </span>
                  <span className="text-[10px] font-medium opacity-75">
                    {str.frequency.toFixed(0)} Hz
                  </span>
                </button>
              )
            })}
          </div>

          {/* Botón opcional de tono de referencia por Web Audio API */}
          <button
            type="button"
            onClick={handleToggleRefTone}
            aria-pressed={isRefTonePlaying}
            className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 ${
              isRefTonePlaying
                ? 'border-sky-400/80 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                : 'border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-zinc-500 hover:bg-zinc-800'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            <span>
              {isRefTonePlaying
                ? `Detener tono (${refToneString.note})`
                : `Tono de referencia (${currentRefTarget.note})`}
            </span>
          </button>
        </div>

        {/* Comprobación rápida de notas del acorde activo */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800/90 bg-zinc-900/50 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-zinc-300">
              Comprobación rápida · {activeChord.id} ({activeChord.name}):
            </span>
            <span className="hidden text-zinc-500 sm:inline">
              toca una nota del acorde para resaltarla
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {chordNotes.map((item) => {
              const isMatched =
                tuner.detectedNote !== null &&
                (tuner.detectedNote.note === item.note ||
                  tuner.detectedNote.pitchClass === item.pitchClass)
              return (
                <span
                  key={`${item.stringNumber}-${item.note}`}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-bold transition-colors ${
                    isMatched
                      ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-300'
                  }`}
                  title={`Cuerda ${item.stringNumber}: ${item.note} (${item.frequency.toFixed(1)} Hz)`}
                >
                  <span className="text-[10px] text-zinc-500">
                    {item.stringNumber}ª
                  </span>
                  <span>{item.note}</span>
                </span>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export default TunerPanel
