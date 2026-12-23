import { useEffect, useMemo, useState } from 'react'
import { CAMERA_PRESETS } from '../data/chords'
import {
  STANDARD_GUITAR_STRINGS,
  type StandardStringInfo,
  useGuitarTuner,
} from '../hooks/useGuitarTuner'
import type { PwaStatus } from '../hooks/usePwaStatus'
import type { CameraPresetId, StringNumber } from '../types/guitar'
import {
  startReferenceTone,
  stopReferenceTone,
  unlockAudioContext,
} from '../utils/audioSynth'

export interface ControlCenterSheetProps {
  isOpen: boolean
  onClose: () => void
  cameraPresetId: CameraPresetId
  onSelectCamera: (id: CameraPresetId) => void
  showLeftHand: boolean
  onToggleLeftHand: () => void
  showRightHandGuide: boolean
  onToggleRightHandGuide: () => void
  showDiagram2D: boolean
  onToggleDiagram2D: () => void
  isMuted: boolean
  onToggleMute: () => void
  volume: number
  onChangeVolume: (volume: number) => void
  pwaStatus: PwaStatus
  onMicActivate?: () => void
}

export function ControlCenterSheet({
  isOpen,
  onClose,
  cameraPresetId,
  onSelectCamera,
  showLeftHand,
  onToggleLeftHand,
  showRightHandGuide,
  onToggleRightHandGuide,
  showDiagram2D,
  onToggleDiagram2D,
  isMuted,
  onToggleMute,
  volume,
  onChangeVolume,
  pwaStatus,
  onMicActivate,
}: ControlCenterSheetProps) {
  const tuner = useGuitarTuner()
  const [isRefTonePlaying, setIsRefTonePlaying] = useState<boolean>(false)
  const [refToneString, setRefToneString] = useState<StandardStringInfo>(
    STANDARD_GUITAR_STRINGS[0],
  )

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

  // Liberar micrófono y tono de referencia al cerrar
  useEffect(() => {
    if (!isOpen) {
      tuner.stop()
      stopReferenceTone()
      setIsRefTonePlaying(false)
    }
  }, [isOpen, tuner.stop])

  useEffect(() => {
    return () => {
      stopReferenceTone()
    }
  }, [])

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

  const handleClose = () => {
    tuner.stop()
    stopReferenceTone()
    setIsRefTonePlaying(false)
    onClose()
  }

  const handleToggleMic = () => {
    if (!tuner.isListening && tuner.micStatus !== 'requesting') {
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
      if (tuner.isListening) {
        tuner.stop()
      }
      const target = currentRefTarget
      setRefToneString(target)
      startReferenceTone(target.frequency)
      setIsRefTonePlaying(true)
    }
  }

  const clampedCents = Math.max(-50, Math.min(50, tuner.cents))
  const needlePercent =
    tuner.pitchStatus === 'idle' ? 50 : 50 + (clampedCents / 50) * 46

  const tunerAccent =
    tuner.pitchStatus === 'afinada'
      ? {
          badge: 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200',
          needle: 'bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.9)]',
          text: 'text-emerald-300',
          label: 'Afinada (±5 cents)',
        }
      : tuner.pitchStatus === 'grave'
        ? {
            badge: 'border-amber-400/70 bg-amber-500/20 text-amber-200',
            needle: 'bg-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.8)]',
            text: 'text-amber-300',
            label: 'Grave · Sube tensión',
          }
        : tuner.pitchStatus === 'aguda'
          ? {
              badge: 'border-rose-400/70 bg-rose-500/20 text-rose-200',
              needle: 'bg-rose-400 shadow-[0_0_14px_rgba(251,113,133,0.8)]',
              text: 'text-rose-300',
              label: 'Aguda · Baja tensión',
            }
          : {
              badge: 'border-white/10 bg-white/5 text-zinc-300',
              needle: 'bg-zinc-500',
              text: 'text-zinc-200',
              label: tuner.isListening ? 'Toca una cuerda...' : 'Micrófono inactivo',
            }

  const pwaDotClass =
    pwaStatus.tone === 'offline'
      ? 'bg-amber-400'
      : pwaStatus.tone === 'update'
        ? 'bg-sky-400 animate-pulse'
        : 'bg-emerald-400'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Centro de Control iOS"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 p-3 pt-4 backdrop-blur-xl sm:items-center sm:p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose()
      }}
    >
      <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-5xl flex-col gap-3.5 overflow-y-auto rounded-[32px] border border-white/15 bg-zinc-900/85 p-4 text-zinc-50 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:p-6">
        {/* Barra superior del Control Center */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white">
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
                <line x1="4" y1="8" x2="20" y2="8" />
                <circle cx="9" cy="8" r="2" fill="currentColor" />
                <line x1="4" y1="16" x2="20" y2="16" />
                <circle cx="15" cy="16" r="2" fill="currentColor" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-white">
                Centro de Control
              </h2>
              <p className="text-xs text-zinc-400">
                Afinador, cámara 3D, manos virtuales y estado PWA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar Centro de Control"
            className="flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-bold text-white transition-colors hover:bg-white/20 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span>Listo</span>
          </button>
        </div>

        {/* Grid Bento estilo iOS Control Center (2 columnas en tablet apaisada / laptop) */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          {/* Columna izquierda: Cámara, Manos 3D, Audio y PWA */}
          <div className="flex flex-col gap-3.5 lg:col-span-5">
            {/* Tarjeta Cámara 3D */}
            <div className="rounded-3xl border border-white/10 bg-black/35 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold tracking-wide text-zinc-400 uppercase">
                  Cámara 3D
                </span>
                <span className="text-xs font-semibold text-zinc-300">
                  {CAMERA_PRESETS.find((c) => c.id === cameraPresetId)?.label}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {CAMERA_PRESETS.map((preset) => {
                  const isActive = preset.id === cameraPresetId
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectCamera(preset.id)}
                      aria-pressed={isActive}
                      className={`flex min-h-[58px] flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                        isActive
                          ? 'border-white/60 bg-white text-zinc-950 shadow-md'
                          : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/12'
                      }`}
                    >
                      <span className="text-xs font-extrabold sm:text-sm">
                        {preset.shortLabel}
                      </span>
                      <span className="mt-0.5 text-[10px] opacity-70">
                        {preset.id === 'front'
                          ? 'Diapasón'
                          : preset.id === 'first-person'
                            ? 'Guitarrista'
                            : 'Pulgar'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Tarjeta Manos 3D y Diagrama 2D */}
            <div className="rounded-3xl border border-white/10 bg-black/35 p-4">
              <span className="mb-3 block text-xs font-bold tracking-wide text-zinc-400 uppercase">
                Guías Visuales 3D / 2D
              </span>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={onToggleLeftHand}
                  aria-pressed={showLeftHand}
                  className={`flex min-h-[72px] flex-col items-start justify-between rounded-2xl border p-3 text-left transition-all active:scale-95 ${
                    showLeftHand
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                      : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      showLeftHand ? 'bg-emerald-400' : 'bg-zinc-600'
                    }`}
                  />
                  <div>
                    <p className="text-xs font-extrabold">Mano izq.</p>
                    <p className="text-[10px] opacity-75">
                      {showLeftHand ? 'Mano 3D' : 'Esquema'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onToggleRightHandGuide}
                  aria-pressed={showRightHandGuide}
                  className={`flex min-h-[72px] flex-col items-start justify-between rounded-2xl border p-3 text-left transition-all active:scale-95 ${
                    showRightHandGuide
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                      : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      showRightHandGuide ? 'bg-sky-400' : 'bg-zinc-600'
                    }`}
                  />
                  <div>
                    <p className="text-xs font-extrabold">Guía der.</p>
                    <p className="text-[10px] opacity-75">
                      {showRightHandGuide ? 'Activa' : 'Oculta'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onToggleDiagram2D}
                  aria-pressed={showDiagram2D}
                  className={`flex min-h-[72px] flex-col items-start justify-between rounded-2xl border p-3 text-left transition-all active:scale-95 ${
                    showDiagram2D
                      ? 'border-white/50 bg-white/18 text-white'
                      : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      showDiagram2D ? 'bg-white' : 'bg-zinc-600'
                    }`}
                  />
                  <div>
                    <p className="text-xs font-extrabold">Caja 2D</p>
                    <p className="text-[10px] opacity-75">
                      {showDiagram2D ? 'Visible' : 'Oculta'}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Tarjeta Audio (Volumen + Mute) + Estado PWA / Instalación */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex min-h-[86px] flex-col justify-between gap-2 rounded-3xl border border-white/10 bg-black/35 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-400 uppercase">
                    Audio
                  </span>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-pressed={isMuted}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold transition-colors active:scale-95 ${
                      isMuted
                        ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                        : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                    }`}
                  >
                    {isMuted ? 'Silencio' : `${Math.round(volume * 100)}%`}
                  </button>
                </div>

                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={isMuted ? 0 : Math.round(volume * 100)}
                  onChange={(event) =>
                    onChangeVolume(Number(event.target.value) / 100)
                  }
                  aria-label="Volumen de la guitarra acústica"
                  className="h-2 w-full cursor-pointer accent-emerald-400"
                />
              </div>

              <div className="flex min-h-[86px] flex-col justify-between rounded-3xl border border-white/10 bg-black/35 p-4">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${pwaDotClass}`} />
                  <span className="text-xs font-bold text-zinc-300">
                    {pwaStatus.label}
                  </span>
                </div>

                {pwaStatus.canInstall ? (
                  <button
                    type="button"
                    onClick={() => void pwaStatus.installApp()}
                    className="mt-2 flex min-h-[34px] items-center justify-center rounded-xl bg-white px-3 text-xs font-extrabold text-zinc-950 transition-colors hover:bg-zinc-200"
                  >
                    Instalar app
                  </button>
                ) : pwaStatus.needRefresh ? (
                  <button
                    type="button"
                    onClick={pwaStatus.applyUpdate}
                    className="mt-2 flex min-h-[34px] items-center justify-center rounded-xl bg-sky-400 px-3 text-xs font-extrabold text-zinc-950 transition-colors hover:bg-sky-300"
                  >
                    Actualizar
                  </button>
                ) : (
                  <span className="text-[11px] text-zinc-500">
                    {pwaStatus.isOnline ? 'Modo offline listo' : 'Trabajando sin red'}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Columna derecha: Afinador Cromático + Tonos de Referencia */}
          <div className="flex flex-col justify-between gap-3.5 rounded-3xl border border-white/10 bg-black/40 p-4 sm:p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold tracking-wide text-zinc-400 uppercase">
                  Afinador con Micrófono
                </span>
                <p className="text-xs text-zinc-500">
                  Autocorrelación 75–360 Hz · Tolerancia ±5 cents
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleMic}
                disabled={tuner.micStatus === 'requesting'}
                className={`flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-extrabold transition-all active:scale-95 disabled:opacity-60 sm:text-sm ${
                  tuner.isListening
                    ? 'border-rose-400/70 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                    : 'border-emerald-400/70 bg-emerald-400 text-zinc-950 hover:bg-emerald-300'
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    tuner.isListening
                      ? 'animate-pulse bg-rose-400'
                      : 'bg-zinc-950'
                  }`}
                />
                <span>
                  {tuner.micStatus === 'requesting'
                    ? 'Solicitando...'
                    : tuner.isListening
                      ? 'Detener micrófono'
                      : 'Activar micrófono'}
                </span>
              </button>
            </div>

            {tuner.errorMessage && (
              <div
                role="alert"
                className="rounded-2xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-medium text-amber-200"
              >
                {tuner.errorMessage}
              </div>
            )}

            {/* Lectura principal + aguja */}
            <div className="rounded-2xl border border-white/10 bg-zinc-950/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div
                    className={`flex h-16 w-20 flex-col items-center justify-center rounded-2xl border ${
                      tuner.pitchStatus === 'afinada'
                        ? 'border-emerald-400 bg-emerald-500/15'
                        : 'border-white/15 bg-white/5'
                    }`}
                  >
                    <span className="text-[10px] font-bold text-zinc-400 uppercase">
                      {tuner.matchedString.stringNumber}ª cuerda
                    </span>
                    <span className={`text-2xl font-black ${tunerAccent.text}`}>
                      {tuner.matchedString.note}
                    </span>
                  </div>

                  <div>
                    <span
                      className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${tunerAccent.badge}`}
                    >
                      {tunerAccent.label}
                    </span>
                    <p className="mt-1 text-xs text-zinc-400 tabular-nums">
                      {tuner.detectedFrequency !== null
                        ? `${tuner.detectedFrequency.toFixed(1)} Hz`
                        : '— Hz'}{' '}
                      ·{' '}
                      {tuner.pitchStatus !== 'idle'
                        ? `${tuner.cents > 0 ? '+' : ''}${tuner.cents} cents`
                        : `Obj. ${tuner.matchedString.frequency.toFixed(1)} Hz`}
                    </p>
                  </div>
                </div>

                {tuner.detectedNote && (
                  <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-1.5 text-right">
                    <p className="text-[10px] font-semibold text-zinc-400 uppercase">
                      Nota
                    </p>
                    <p className="text-lg font-black text-white">
                      {tuner.detectedNote.note}
                    </p>
                  </div>
                )}
              </div>

              {/* Barra/Aguja de afinación */}
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-[10px] font-bold text-zinc-500">
                  <span>♭ -50</span>
                  <span className="text-emerald-400">0 · Afinada</span>
                  <span>+50 ♯</span>
                </div>
                <div className="relative h-8 w-full overflow-hidden rounded-full border border-white/10 bg-black/70">
                  <div className="absolute inset-y-0 left-1/2 w-[10%] -translate-x-1/2 bg-emerald-500/20" />
                  <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-emerald-400/70" />
                  <div
                    className={`absolute top-1 bottom-1 w-3 -translate-x-1/2 rounded-full transition-all duration-75 ${tunerAccent.needle}`}
                    style={{ left: `${needlePercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Selector Auto / E2–E4 + Tono de referencia */}
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-7 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectTarget('auto')}
                  aria-pressed={tuner.targetMode === 'auto'}
                  className={`flex min-h-[46px] flex-col items-center justify-center rounded-2xl border text-xs font-extrabold transition-all active:scale-95 ${
                    tuner.targetMode === 'auto'
                      ? 'border-white bg-white text-zinc-950'
                      : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/12'
                  }`}
                >
                  <span>Auto</span>
                </button>
                {STANDARD_GUITAR_STRINGS.map((str) => {
                  const selected = tuner.targetMode === str.stringNumber
                  return (
                    <button
                      key={str.stringNumber}
                      type="button"
                      onClick={() => handleSelectTarget(str.stringNumber)}
                      aria-pressed={selected}
                      className={`flex min-h-[46px] flex-col items-center justify-center rounded-2xl border text-xs font-extrabold transition-all active:scale-95 ${
                        selected
                          ? 'border-white bg-white text-zinc-950'
                          : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/12'
                      }`}
                    >
                      <span>{str.note}</span>
                      <span className="text-[9px] font-medium opacity-70">
                        {str.stringNumber}ª
                      </span>
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={handleToggleRefTone}
                aria-pressed={isRefTonePlaying}
                className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border text-sm font-bold transition-all active:scale-[0.99] ${
                  isRefTonePlaying
                    ? 'border-sky-400/70 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                    : 'border-white/15 bg-white/8 text-zinc-100 hover:bg-white/14'
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4.5 w-4.5"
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
                    ? `Detener tono de referencia (${refToneString.note} · ${refToneString.frequency.toFixed(1)} Hz)`
                    : `Tono de referencia (${currentRefTarget.note} · ${currentRefTarget.frequency.toFixed(1)} Hz)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ControlCenterSheet
