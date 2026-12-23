import { lazy, Suspense, useEffect, useState } from 'react'
import { ChordDiagram2D } from './components/ChordDiagram2D'
import { StrummingPattern } from './components/StrummingPattern'
import { TunerPanel } from './components/TunerPanel'
import {
  CAMERA_PRESETS,
  CHORD_LIST,
  FINGER_NUMBERS,
  FINGER_PALETTE,
  PLAYBACK_SPEEDS,
  STRING_TUNING,
} from './data/chords'
import type { StrummingPatternId } from './data/strumming'
import { useChordPlayback } from './hooks/useChordPlayback'
import { usePwaStatus } from './hooks/usePwaStatus'
import type { StringNumber } from './types/guitar'

const GuitarNeck3D = lazy(() => import('./components/GuitarNeck3D'))

const ALL_STRINGS: readonly StringNumber[] = [6, 5, 4, 3, 2, 1]

function NeckViewerSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full w-full flex-col items-center justify-center gap-4 bg-zinc-950 px-6"
    >
      {/* Silueta ligera tipo skeleton del mástil */}
      <div className="relative h-24 w-full max-w-2xl overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/70">
        <div className="absolute inset-y-0 left-10 w-2 bg-zinc-700/70" />
        <div className="flex h-full flex-col justify-evenly px-4 opacity-50">
          <div className="h-[2px] w-full animate-pulse rounded bg-zinc-700" />
          <div className="h-[2px] w-full animate-pulse rounded bg-zinc-700" />
          <div className="h-[1.5px] w-full animate-pulse rounded bg-zinc-700" />
          <div className="h-[1.5px] w-full animate-pulse rounded bg-zinc-700" />
          <div className="h-px w-full animate-pulse rounded bg-zinc-700" />
          <div className="h-px w-full animate-pulse rounded bg-zinc-700" />
        </div>
      </div>

      <div className="flex items-center gap-2.5 text-xs font-semibold text-zinc-400 sm:text-sm">
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-700 border-t-emerald-400"
          aria-hidden="true"
        />
        <span>Inicializando visor 3D del mástil...</span>
      </div>
    </div>
  )
}

export function App() {
  const [cameraIndex, setCameraIndex] = useState<number>(0)
  const [isTunerOpen, setIsTunerOpen] = useState<boolean>(false)
  const [showDiagram2D, setShowDiagram2D] = useState<boolean>(true)
  const [strummingPatternId, setStrummingPatternId] =
    useState<StrummingPatternId>('pop-4-4')
  const [isStrummingCollapsed, setIsStrummingCollapsed] =
    useState<boolean>(false)
  const [showLeftHand, setShowLeftHand] = useState<boolean>(true)
  const [showRightHandGuide, setShowRightHandGuide] = useState<boolean>(false)

  const playback = useChordPlayback()
  const pwaStatus = usePwaStatus()

  const {
    progression,
    currentStepIndex,
    activeChordId,
    activeChord,
    previousChord,
    nextChordId,
    nextChord,
    transitionKey,
    isPlaying,
    speed,
    bpm,
    currentBeat,
    currentSubdivision,
    beatsPerChord,
    isMuted,
    togglePlay,
    setSpeed,
    selectChord,
    selectStep,
    toggleMute,
    reset,
  } = playback

  const activeCamera = CAMERA_PRESETS[cameraIndex]
  const nextStepIndex = (currentStepIndex + 1) % progression.length
  const beatNumbers = Array.from({ length: beatsPerChord }, (_, idx) => idx + 1)

  const handleCycleCamera = () => {
    setCameraIndex((prev) => (prev + 1) % CAMERA_PRESETS.length)
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      if (event.code === 'Space' && target?.tagName !== 'BUTTON') {
        event.preventDefault()
        togglePlay()
        return
      }

      const key = event.key.toLowerCase()
      if (key === 'c') {
        setCameraIndex((prev) => (prev + 1) % CAMERA_PRESETS.length)
        return
      }

      if (key === 'm') {
        toggleMute()
        return
      }

      if (key === 'r') {
        reset()
        return
      }

      if (key === 't') {
        setIsTunerOpen((prev) => !prev)
        return
      }

      if (key === 'd') {
        setShowDiagram2D((prev) => !prev)
        return
      }

      if (key === 'l') {
        setShowLeftHand((prev) => !prev)
        return
      }

      if (key === 'g') {
        setShowRightHandGuide((prev) => !prev)
        return
      }

      const chordIdx = Number(event.key) - 1
      if (chordIdx >= 0 && chordIdx < CHORD_LIST.length) {
        selectChord(CHORD_LIST[chordIdx].id)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [togglePlay, toggleMute, reset, selectChord])

  const pwaDotClass =
    pwaStatus.tone === 'offline'
      ? 'bg-amber-400'
      : pwaStatus.tone === 'update'
        ? 'bg-sky-400 animate-pulse'
        : 'bg-emerald-400'

  return (
    <div
      className="flex h-dvh w-screen flex-col overflow-hidden bg-zinc-950 text-zinc-50 select-none"
      style={{
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Barra superior compacta */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950/95 px-3 py-2 sm:px-5">
        {/* Identidad compacta */}
        <div className="flex shrink-0 items-center gap-2.5">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-100 shadow-inner"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="4" y="3" width="16" height="18" rx="3" />
              <line x1="4" y1="8" x2="20" y2="8" />
              <line x1="9" y1="3" x2="9" y2="21" />
              <line x1="15" y1="3" x2="15" y2="21" />
              <circle cx="9" cy="13" r="1.8" fill="#22c55e" stroke="none" />
              <circle cx="15" cy="17" r="1.8" fill="#3b82f6" stroke="none" />
            </svg>
          </div>
          <div className="hidden leading-tight md:block">
            <h1 className="text-sm font-bold tracking-tight text-zinc-50">Guitar 3D</h1>
            <p className="text-xs text-zinc-400">Acústica · Práctica Guiada</p>
          </div>
        </div>

        {/* Selector táctil de acordes */}
        <nav
          aria-label="Selector de acordes"
          className="flex min-w-0 items-center gap-1 overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/90 p-1"
        >
          {CHORD_LIST.map((chord) => {
            const isSelected = chord.id === activeChordId
            return (
              <button
                key={chord.id}
                type="button"
                onClick={() => selectChord(chord.id)}
                aria-pressed={isSelected}
                aria-label={`Acorde ${chord.id} (${chord.name})`}
                className={`flex min-h-[44px] min-w-[52px] shrink-0 items-center justify-center rounded-xl px-3 text-base font-bold tracking-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 sm:min-w-[62px] sm:text-lg ${
                  isSelected
                    ? 'bg-zinc-50 text-zinc-950 shadow-sm'
                    : 'text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50 active:bg-zinc-700'
                }`}
              >
                {chord.id}
              </button>
            )
          })}
        </nav>

        {/* Estado de vista, verificador con micrófono y PWA */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setIsTunerOpen(true)}
            aria-expanded={isTunerOpen}
            aria-haspopup="dialog"
            className={`flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 ${
              isTunerOpen
                ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200'
                : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/80 hover:bg-emerald-500/20'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0 text-emerald-300"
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
            <span className="hidden lg:inline">Verificar con micrófono</span>
            <span className="lg:hidden">Afinador</span>
          </button>

          <div
            className="hidden items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 xl:flex"
            title={activeCamera.description}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 text-zinc-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span className="text-zinc-400">Vista:</span>
            <span className="text-zinc-50">{activeCamera.label}</span>
          </div>

          {pwaStatus.canInstall && (
            <button
              type="button"
              onClick={() => void pwaStatus.installApp()}
              aria-label="Instalar Guitar 3D como aplicación"
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-600 bg-zinc-100 px-3 py-1.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span className="hidden sm:inline">Instalar</span>
            </button>
          )}

          {pwaStatus.needRefresh ? (
            <button
              type="button"
              onClick={pwaStatus.applyUpdate}
              className="flex min-h-[40px] items-center gap-2 rounded-xl border border-sky-500/60 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <span className={`h-2 w-2 rounded-full ${pwaDotClass}`} aria-hidden="true" />
              <span>{pwaStatus.label}</span>
            </button>
          ) : (
            <div
              className="flex min-h-[40px] items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200"
              role="status"
              aria-live="polite"
            >
              <span className={`h-2 w-2 rounded-full ${pwaDotClass}`} aria-hidden="true" />
              <span className="hidden sm:inline">{pwaStatus.label}</span>
              <span className="sm:hidden">PWA</span>
            </div>
          )}
        </div>
      </header>

      {/* Tira compacta de progresión guiada (acorde actual, siguiente y reiniciar) */}
      <section
        aria-label="Progresión de práctica"
        className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800/80 bg-zinc-900/60 px-3 py-1.5 sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
          <span className="hidden shrink-0 text-xs font-semibold tracking-wide text-zinc-400 uppercase md:inline">
            Progresión
          </span>

          <ol className="flex items-center gap-1">
            {progression.map((chordId, idx) => {
              const isCurrent = idx === currentStepIndex
              const isNext = idx === nextStepIndex
              return (
                <li key={`${chordId}-${idx}`} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => selectStep(idx)}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`flex min-h-[34px] min-w-[44px] items-center justify-center rounded-lg border px-2.5 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 sm:text-sm ${
                      isCurrent
                        ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200 shadow-sm'
                        : isNext
                          ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                          : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                    title={
                      isCurrent
                        ? `Actual: ${chordId}`
                        : isNext
                          ? `Siguiente: ${chordId}`
                          : `Saltar a ${chordId}`
                    }
                  >
                    {chordId}
                  </button>
                  {idx < progression.length - 1 && (
                    <span className="text-xs text-zinc-600" aria-hidden="true">
                      →
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </div>

        {/* Resumen Actual -> Siguiente + botón Reiniciar */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-1 text-xs sm:flex">
            <span className="text-zinc-400">Actual:</span>
            <span className="font-bold text-emerald-300">{activeChordId}</span>
            <span className="text-zinc-600" aria-hidden="true">
              →
            </span>
            <span className="text-zinc-400">Siguiente:</span>
            <span className="font-bold text-amber-300">
              {nextChordId}
              <span className="hidden font-normal text-zinc-400 xl:inline">
                {' '}
                ({nextChord.name})
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowDiagram2D((prev) => !prev)}
            aria-pressed={showDiagram2D}
            aria-label={
              showDiagram2D ? 'Ocultar diagrama 2D' : 'Mostrar diagrama 2D'
            }
            className={`flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 ${
              showDiagram2D
                ? 'border-zinc-400 bg-zinc-100 text-zinc-950 hover:bg-white'
                : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <rect x="4" y="3" width="16" height="18" rx="2" />
              <line x1="4" y1="7" x2="20" y2="7" strokeWidth="2.8" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
              <line x1="9" y1="7" x2="9" y2="21" />
              <line x1="15" y1="7" x2="15" y2="21" />
            </svg>
            <span className="hidden sm:inline">Diagrama 2D</span>
            <span className="sm:hidden">2D</span>
          </button>

          <button
            type="button"
            onClick={reset}
            aria-label="Reiniciar progresión desde el principio"
            className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-800 active:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 text-zinc-300"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>Reiniciar</span>
          </button>
        </div>
      </section>

      {/* Área central: Visor 3D interactivo del mástil */}
      <main className="flex min-h-0 flex-1 p-2.5 sm:p-3.5">
        <section
          aria-label="Visor 3D del mástil"
          className="relative flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
        >
          {/* Escena 3D interactiva cargada de forma diferida con Suspense */}
          <div className="absolute inset-0">
            <Suspense fallback={<NeckViewerSkeleton />}>
              <GuitarNeck3D
                chord={activeChord}
                previousChord={previousChord}
                transitionKey={transitionKey}
                cameraPreset={activeCamera.id}
                isPlaying={isPlaying}
                speed={speed}
                currentBeat={currentBeat}
                currentSubdivision={currentSubdivision}
                strummingPatternId={strummingPatternId}
                showLeftHand={showLeftHand}
                showRightHandGuide={showRightHandGuide}
              />
            </Suspense>
          </div>

          {/* HUD superior flotante (no bloquea el arrastre táctil del 3D) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
            <div className="flex items-center gap-2.5 rounded-2xl border border-zinc-800/90 bg-zinc-950/75 px-3.5 py-2 backdrop-blur-sm">
              <span className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                {activeChord.id}
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-zinc-200 sm:text-base">
                  {activeChord.name}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {activeCamera.label} ·{' '}
                  {isPlaying
                    ? `Pulso ${currentBeat}/${beatsPerChord} · ${bpm} BPM`
                    : `Pausa · ${bpm} BPM`}
                </p>
              </div>
            </div>

            {/* Estado rápido de las 6 cuerdas (6ª grave -> 1ª aguda) */}
            <div
              className="flex items-center gap-1 rounded-2xl border border-zinc-800/90 bg-zinc-950/75 px-2.5 py-1.5 backdrop-blur-sm"
              aria-label="Estado de las seis cuerdas"
            >
              {ALL_STRINGS.map((str) => {
                const fingerPlacement = activeChord.fingers.find((f) => f.string === str)
                const isMuted = activeChord.mutedStrings.includes(str)
                const isOpen = activeChord.openStrings.includes(str)
                const fingerColor = fingerPlacement
                  ? FINGER_PALETTE[fingerPlacement.finger]
                  : null

                return (
                  <div
                    key={str}
                    className="flex flex-col items-center gap-0.5 px-1"
                    title={`Cuerda ${str} (${STRING_TUNING[str]})`}
                  >
                    <span className="text-[10px] font-semibold text-zinc-500">
                      {str}ª
                    </span>
                    {fingerColor && fingerPlacement ? (
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-zinc-950 ${fingerColor.bgClass}`}
                      >
                        {fingerPlacement.fret}
                      </span>
                    ) : isMuted ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-red-500/60 bg-red-500/20 text-xs font-bold text-red-300">
                        ×
                      </span>
                    ) : isOpen ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-emerald-400/70 bg-emerald-500/15 text-xs font-bold text-emerald-300">
                        ○
                      </span>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Diagrama 2D sincronizado en esquina lateral (colapsable sin tapar trastes 1-4) */}
          {showDiagram2D && (
            <div className="pointer-events-none absolute top-[68px] right-3 z-20 sm:top-[72px] sm:right-4">
              <ChordDiagram2D
                chord={activeChord}
                onClose={() => setShowDiagram2D(false)}
              />
            </div>
          )}

          {/* HUD inferior flotante: leyenda fija de dedos y pista táctil */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-zinc-800/90 bg-zinc-950/75 px-3 py-1.5 text-xs text-zinc-300 backdrop-blur-sm">
              <span className="font-semibold text-zinc-400">Dedos:</span>
              {FINGER_NUMBERS.map((num) => {
                const spec = FINGER_PALETTE[num]
                return (
                  <span key={num} className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${spec.bgClass}`}
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-zinc-100">
                      {num} {spec.label}
                    </span>
                  </span>
                )
              })}
              <span className="hidden text-zinc-600 sm:inline">|</span>
              <span className="hidden items-center gap-1 text-emerald-300 sm:inline-flex">
                <span>○</span> Al aire
              </span>
              <span className="hidden items-center gap-1 text-red-300 sm:inline-flex">
                <span>×</span> Muteada
              </span>
            </div>

            {/* Interruptores discretos de Mano izq. (Mano 3D / Esquema) y Guía der. */}
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-zinc-800/90 bg-zinc-950/80 p-1 text-xs backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setShowLeftHand((prev) => !prev)}
                aria-pressed={showLeftHand}
                title={
                  showLeftHand
                    ? 'Modo Mano 3D activo (pulsa para cambiar a Esquema)'
                    : 'Modo Esquema activo (pulsa para mostrar Mano izquierda 3D)'
                }
                className={`flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 ${
                  showLeftHand
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500 hover:text-white'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    showLeftHand ? 'bg-emerald-400' : 'bg-zinc-500'
                  }`}
                  aria-hidden="true"
                />
                <span>{showLeftHand ? 'Mano izq.' : 'Esquema'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRightHandGuide((prev) => !prev)}
                aria-pressed={showRightHandGuide}
                title="Mostrar u ocultar guía 3D de rasgueo (mano derecha / púa)"
                className={`flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 ${
                  showRightHandGuide
                    ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-500 hover:text-zinc-100'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    showRightHandGuide ? 'bg-sky-400' : 'bg-zinc-600'
                  }`}
                  aria-hidden="true"
                />
                <span>Guía der.</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Tira colapsable de patrones visuales de rasgueo sincronizados con el pulso */}
      <StrummingPattern
        patternId={strummingPatternId}
        onSelectPattern={setStrummingPatternId}
        currentSubdivision={currentSubdivision}
        isPlaying={isPlaying}
        isCollapsed={isStrummingCollapsed}
        onToggleCollapse={() => setIsStrummingCollapsed((prev) => !prev)}
      />

      {/* Barra inferior táctil: Play/Pausa, metrónomo visual, velocidad, audio y cámara */}
      <footer className="shrink-0 border-t border-zinc-800 bg-zinc-950/95 px-3 py-2.5 sm:px-5 sm:py-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 lg:flex-nowrap">
          {/* Play / Pausa */}
          <button
            type="button"
            onClick={togglePlay}
            aria-pressed={isPlaying}
            className={`flex h-14 min-w-[132px] items-center justify-center gap-2 rounded-2xl px-4 text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-w-[154px] sm:px-5 sm:text-lg ${
              isPlaying
                ? 'border border-amber-400/70 bg-amber-400 text-zinc-950 hover:bg-amber-300 active:bg-amber-500 focus-visible:outline-amber-300'
                : 'border border-emerald-400/70 bg-emerald-500 text-zinc-950 hover:bg-emerald-400 active:bg-emerald-600 focus-visible:outline-emerald-300'
            }`}
          >
            {isPlaying ? (
              <>
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5 fill-current sm:h-6 sm:w-6"
                  aria-hidden="true"
                >
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
                <span>Pausa</span>
              </>
            ) : (
              <>
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5 fill-current sm:h-6 sm:w-6"
                  aria-hidden="true"
                >
                  <path d="M6.5 4.8a1 1 0 0 1 1.52-.85l11.2 7.2a1 1 0 0 1 0 1.7l-11.2 7.2a1 1 0 0 1-1.52-.85V4.8Z" />
                </svg>
                <span>Play</span>
              </>
            )}
          </button>

          {/* Metrónomo visual de compás 4/4 + BPM */}
          <div
            role="status"
            aria-label={`Metrónomo visual: tiempo ${currentBeat} de ${beatsPerChord} a ${bpm} BPM`}
            className="flex h-14 items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 px-3.5"
          >
            <div className="flex items-center gap-1.5">
              {beatNumbers.map((beat) => {
                const isActiveBeat = isPlaying && currentBeat === beat
                const isAccentBeat = beat === 1
                return (
                  <span
                    key={beat}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold transition-all duration-100 ${
                      isActiveBeat
                        ? isAccentBeat
                          ? 'scale-110 bg-emerald-400 text-zinc-950 shadow-[0_0_14px_rgba(52,211,153,0.75)]'
                          : 'scale-105 bg-zinc-100 text-zinc-950 shadow-[0_0_10px_rgba(244,244,245,0.5)]'
                        : isAccentBeat
                          ? 'border border-emerald-500/40 bg-zinc-950 text-emerald-300/80'
                          : 'border border-zinc-700 bg-zinc-950 text-zinc-500'
                    }`}
                  >
                    {beat}
                  </span>
                )
              })}
            </div>
            <div className="hidden leading-tight sm:block">
              <p className="text-xs font-bold text-zinc-200">{bpm} BPM</p>
              <p className="text-[10px] font-medium text-zinc-400">Compás 4/4</p>
            </div>
          </div>

          {/* Selector táctil de velocidad 0.5x / 0.75x / 1x */}
          <div
            role="group"
            aria-label="Velocidad de reproducción"
            className="flex h-14 items-center gap-1 rounded-2xl border border-zinc-800 bg-zinc-900 p-1.5"
          >
            <span className="hidden px-2 text-xs font-semibold tracking-wide text-zinc-400 uppercase xl:inline">
              Velocidad
            </span>
            {PLAYBACK_SPEEDS.map((option) => {
              const isActive = speed === option
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSpeed(option)}
                  aria-pressed={isActive}
                  className={`flex h-full min-w-[58px] items-center justify-center rounded-xl px-2.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 sm:min-w-[68px] sm:text-base ${
                    isActive
                      ? 'bg-zinc-50 text-zinc-950 shadow-sm'
                      : 'text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50 active:bg-zinc-700'
                  }`}
                >
                  {option}x
                </button>
              )
            })}
          </div>

          {/* Botón táctil Mute / Unmute de audio Web Audio */}
          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={isMuted}
            aria-label={isMuted ? 'Activar sonido del metrónomo y rasgueo' : 'Silenciar sonido'}
            title={isMuted ? 'Audio silenciado (pulsar para activar)' : 'Audio activo (pulsar para silenciar)'}
            className={`flex h-14 min-w-[56px] items-center justify-center gap-2 rounded-2xl border px-3.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 xl:min-w-[116px] ${
              isMuted
                ? 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
            }`}
          >
            {isMuted ? (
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
                <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </svg>
            ) : (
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
                <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
            <span className="hidden xl:inline">{isMuted ? 'Silencio' : 'Sonido'}</span>
          </button>

          {/* Botón táctil para cambiar cámara */}
          <button
            type="button"
            onClick={handleCycleCamera}
            aria-label={`Cambiar cámara. Vista actual: ${activeCamera.label}`}
            className="flex h-14 min-w-[152px] items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-zinc-900 px-3.5 text-sm font-bold text-zinc-50 transition-colors hover:border-zinc-500 hover:bg-zinc-800 active:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 sm:min-w-[208px] sm:px-4 sm:text-base"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0 text-zinc-300"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span className="hidden sm:inline">Cámara:</span>
            <span className="rounded-lg bg-zinc-800 px-2 py-0.5 text-xs font-bold text-zinc-100 sm:text-sm">
              {activeCamera.label}
            </span>
          </button>
        </div>
      </footer>

      {/* Panel compacto de afinador cromático y verificación con micrófono */}
      <TunerPanel
        isOpen={isTunerOpen}
        activeChord={activeChord}
        onClose={() => setIsTunerOpen(false)}
        onMicActivate={() => {
          if (isPlaying) {
            togglePlay()
          }
        }}
      />
    </div>
  )
}

export default App
