import { lazy, Suspense, useEffect, useState } from 'react'
import { ABDrillView } from './components/ABDrillView'
import { ChordDiagram2D } from './components/ChordDiagram2D'
import { ControlCenterSheet } from './components/ControlCenterSheet'
import {
  type AppTabId,
  DynamicIslandBar,
} from './components/DynamicIslandBar'
import { LibraryView } from './components/LibraryView'
import { ProgressBentoView } from './components/ProgressBentoView'
import { StrummingPattern } from './components/StrummingPattern'
import {
  CAMERA_PRESETS,
  CHORD_LIST,
  FINGER_NUMBERS,
  FINGER_PALETTE,
  PLAYBACK_SPEEDS,
  STRING_TUNING,
} from './data/chords'
import {
  PROGRESSION_LIBRARY,
  type ProgressionPreset,
} from './data/progressions'
import type { StrummingPatternId } from './data/strumming'
import { useChordPlayback } from './hooks/useChordPlayback'
import { usePracticeStats } from './hooks/usePracticeStats'
import { usePwaStatus } from './hooks/usePwaStatus'
import type {
  CameraPresetId,
  ChordId,
  PlaybackSpeed,
  StringNumber,
} from './types/guitar'

const GuitarNeck3D = lazy(() => import('./components/GuitarNeck3D'))

const ALL_STRINGS: readonly StringNumber[] = [6, 5, 4, 3, 2, 1]

function NeckViewerSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full w-full flex-col items-center justify-center gap-4 bg-zinc-950 px-6"
    >
      <div className="relative h-24 w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-zinc-900/70">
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

interface DockItem {
  id: AppTabId
  label: string
}

const DOCK_ITEMS: readonly DockItem[] = [
  { id: 'studio', label: 'Estudio' },
  { id: 'progress', label: 'Progreso' },
  { id: 'drill', label: 'Entreno A/B' },
  { id: 'library', label: 'Biblioteca' },
] as const

export function App() {
  const [activeTab, setActiveTab] = useState<AppTabId>('studio')
  const [cameraIndex, setCameraIndex] = useState<number>(0)
  const [isControlCenterOpen, setIsControlCenterOpen] = useState<boolean>(false)
  const [showDiagram2D, setShowDiagram2D] = useState<boolean>(true)
  const [strummingPatternId, setStrummingPatternId] =
    useState<StrummingPatternId>('pop-4-4')
  const [isStrummingCollapsed, setIsStrummingCollapsed] =
    useState<boolean>(false)
  const [showLeftHand, setShowLeftHand] = useState<boolean>(true)
  const [showRightHandGuide, setShowRightHandGuide] = useState<boolean>(false)
  const [activeProgressionId, setActiveProgressionId] = useState<string | null>(
    PROGRESSION_LIBRARY[0].id,
  )

  const stats = usePracticeStats()
  const pwaStatus = usePwaStatus()
  const playback = useChordPlayback({
    onChordTransition: stats.recordChordChange,
  })

  const {
    progression,
    currentStepIndex,
    activeChordId,
    activeChord,
    previousChord,
    nextChordId,
    transitionKey,
    isPlaying,
    speed,
    bpm,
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
  } = playback

  const activeCamera = CAMERA_PRESETS[cameraIndex]
  const nextStepIndex = (currentStepIndex + 1) % progression.length

  // Registrar minutos de práctica reales mientras corre la reproducción en Estudio
  useEffect(() => {
    if (!isPlaying || activeTab !== 'studio') return
    const tickId = window.setInterval(() => {
      stats.recordPracticeTick(5, activeChordId)
    }, 5000)
    return () => window.clearInterval(tickId)
  }, [isPlaying, activeTab, activeChordId, stats.recordPracticeTick])

  const handleSelectCamera = (presetId: CameraPresetId) => {
    const idx = CAMERA_PRESETS.findIndex((c) => c.id === presetId)
    if (idx >= 0) setCameraIndex(idx)
  }

  const handleCycleCamera = () => {
    setCameraIndex((prev) => (prev + 1) % CAMERA_PRESETS.length)
  }

  const handleSwitchTab = (tab: AppTabId) => {
    if (tab !== 'studio' && isPlaying) {
      pause()
    }
    setActiveTab(tab)
  }

  const handlePracticeChordFromProgress = (chordId: ChordId) => {
    selectChord(chordId)
    setActiveTab('studio')
  }

  const handleLoadLibraryPreset = (preset: ProgressionPreset) => {
    loadProgression(preset.chords, preset.speed)
    setStrummingPatternId(preset.strummingPatternId)
    setActiveProgressionId(preset.id)
    setActiveTab('studio')
  }

  const handleOpenDrillInStudio = (
    chordA: ChordId,
    chordB: ChordId,
    drillSpeed: PlaybackSpeed,
  ) => {
    loadProgression([chordA, chordB], drillSpeed)
    setActiveProgressionId(null)
    setActiveTab('studio')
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

      if (
        event.code === 'Space' &&
        activeTab === 'studio' &&
        !isControlCenterOpen &&
        target?.tagName !== 'BUTTON'
      ) {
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
      if (key === 'r' && activeTab === 'studio') {
        reset()
        return
      }
      if (key === 't') {
        setIsControlCenterOpen((prev) => !prev)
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
      if (
        activeTab === 'studio' &&
        chordIdx >= 0 &&
        chordIdx < CHORD_LIST.length
      ) {
        selectChord(CHORD_LIST[chordIdx].id)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeTab, isControlCenterOpen, togglePlay, toggleMute, reset, selectChord])

  return (
    <div
      className="relative flex h-dvh w-screen flex-col overflow-hidden bg-[#060609] text-zinc-50 select-none"
      style={{
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Fondo ambiental sutil estilo iOS dark glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 12%, rgba(52, 211, 153, 0.08), transparent 38%), radial-gradient(circle at 84% 16%, rgba(56, 189, 248, 0.08), transparent 40%), radial-gradient(circle at 50% 92%, rgba(168, 85, 247, 0.06), transparent 42%)',
        }}
      />

      {/* Cápsula superior estilo Dynamic Island */}
      <DynamicIslandBar
        activeTab={activeTab}
        activeChord={activeChord}
        isPlaying={isPlaying}
        currentBeat={currentBeat}
        beatsPerChord={beatsPerChord}
        bpm={bpm}
        activeCamera={activeCamera}
        pwaStatus={pwaStatus}
        isControlCenterOpen={isControlCenterOpen}
        onSelectChord={selectChord}
        onOpenControlCenter={() => setIsControlCenterOpen(true)}
      />

      {/* Área principal de contenido (pestañas Estudio / Progreso / Entreno A/B / Biblioteca) */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col px-2.5 py-1.5 sm:px-4">
        {/* Vista ESTUDIO (mantiene el Canvas 3D montado para cambios de pestaña instantáneos) */}
        <div
          className={`min-h-0 flex-1 flex-col gap-2 ${
            activeTab === 'studio' ? 'flex' : 'hidden'
          }`}
        >
          {/* Contenedor Bento a pantalla completa del visor 3D */}
          <section
            aria-label="Visor 3D del mástil"
            className="relative flex min-h-0 flex-1 overflow-hidden rounded-[28px] border border-white/12 bg-zinc-950/90 shadow-[0_18px_50px_rgba(0,0,0,0.55)]"
          >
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

            {/* HUD superior flotante glass */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
              {/* Progresión activa compacta + Siguiente */}
              <div className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/12 bg-zinc-950/75 px-2.5 py-1.5 backdrop-blur-xl">
                {progression.map((chordId, idx) => {
                  const isCurrent = idx === currentStepIndex
                  const isNext = idx === nextStepIndex
                  return (
                    <div
                      key={`${chordId}-${idx}`}
                      className="flex shrink-0 items-center gap-1"
                    >
                      <button
                        type="button"
                        onClick={() => selectStep(idx)}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={`flex min-h-[30px] min-w-[38px] items-center justify-center rounded-xl px-2 text-xs font-extrabold transition-all active:scale-95 ${
                          isCurrent
                            ? 'bg-emerald-400 text-zinc-950 shadow-sm'
                            : isNext
                              ? 'border border-amber-400/60 bg-amber-500/15 text-amber-200'
                              : 'bg-white/6 text-zinc-400 hover:bg-white/12 hover:text-white'
                        }`}
                      >
                        {chordId}
                      </button>
                      {idx < progression.length - 1 && (
                        <span className="text-[10px] text-zinc-600" aria-hidden="true">
                          →
                        </span>
                      )}
                    </div>
                  )
                })}
                <span className="ml-1 hidden text-[11px] font-semibold text-zinc-400 md:inline">
                  Sig: <strong className="text-amber-300">{nextChordId}</strong>
                </span>
              </div>

              {/* Estado de las 6 cuerdas */}
              <div
                className="flex items-center gap-1 rounded-2xl border border-white/12 bg-zinc-950/75 px-2.5 py-1.5 backdrop-blur-xl"
                aria-label="Estado de las seis cuerdas"
              >
                {ALL_STRINGS.map((str) => {
                  const fingerPlacement = activeChord.fingers.find(
                    (f) => f.string === str,
                  )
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
                      <span className="text-[9px] font-bold text-zinc-500">
                        {str}ª
                      </span>
                      {fingerColor && fingerPlacement ? (
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black text-zinc-950 ${fingerColor.bgClass}`}
                        >
                          {fingerPlacement.fret}
                        </span>
                      ) : isMuted ? (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full border border-red-500/60 bg-red-500/20 text-[11px] font-bold text-red-300">
                          ×
                        </span>
                      ) : isOpen ? (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full border border-emerald-400/70 bg-emerald-500/15 text-[11px] font-bold text-emerald-300">
                          ○
                        </span>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Diagrama 2D flotante colapsable */}
            {showDiagram2D && (
              <div className="pointer-events-none absolute top-[68px] right-3 z-20 sm:top-[72px] sm:right-4">
                <ChordDiagram2D
                  chord={activeChord}
                  onClose={() => setShowDiagram2D(false)}
                />
              </div>
            )}

            {/* HUD inferior del visor 3D: leyenda de dedos + controles rápidos de transporte y toggles */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-end justify-between gap-2 p-3 sm:p-4">
              {/* Leyenda fija de dedos */}
              <div className="hidden flex-wrap items-center gap-2.5 rounded-2xl border border-white/12 bg-zinc-950/75 px-3 py-1.5 text-xs text-zinc-300 backdrop-blur-xl md:flex">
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
              </div>

              {/* Barra flotante compacta de transporte táctil dentro del Estudio */}
              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/14 bg-zinc-950/80 p-1.5 shadow-xl backdrop-blur-2xl">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-pressed={isPlaying}
                  className={`flex h-11 min-w-[104px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-extrabold transition-all active:scale-95 ${
                    isPlaying
                      ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                      : 'bg-emerald-400 text-zinc-950 hover:bg-emerald-300'
                  }`}
                >
                  {isPlaying ? 'Pausa' : 'Play'}
                </button>

                <div
                  role="group"
                  aria-label="Velocidad de práctica"
                  className="flex items-center gap-0.5 rounded-xl border border-white/10 bg-black/45 p-0.5"
                >
                  {PLAYBACK_SPEEDS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSpeed(option)}
                      aria-pressed={speed === option}
                      className={`flex h-10 min-w-[48px] items-center justify-center rounded-lg px-2 text-xs font-extrabold transition-all ${
                        speed === option
                          ? 'bg-white text-zinc-950'
                          : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {option}x
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={reset}
                  aria-label="Reiniciar progresión"
                  className="flex h-11 items-center justify-center rounded-xl border border-white/12 bg-white/8 px-3 text-xs font-bold text-zinc-200 hover:bg-white/15 active:scale-95"
                >
                  Reiniciar
                </button>

                <button
                  type="button"
                  onClick={handleCycleCamera}
                  aria-label={`Cambiar cámara. Actual: ${activeCamera.label}`}
                  className="hidden h-11 items-center justify-center rounded-xl border border-white/12 bg-white/8 px-3 text-xs font-bold text-zinc-100 hover:bg-white/15 active:scale-95 sm:flex"
                >
                  {activeCamera.shortLabel}
                </button>

                <button
                  type="button"
                  onClick={() => setShowDiagram2D((prev) => !prev)}
                  aria-pressed={showDiagram2D}
                  className={`flex h-11 items-center justify-center rounded-xl border px-3 text-xs font-bold transition-all active:scale-95 ${
                    showDiagram2D
                      ? 'border-white/50 bg-white text-zinc-950'
                      : 'border-white/12 bg-white/8 text-zinc-300 hover:bg-white/15'
                  }`}
                >
                  2D
                </button>

                <button
                  type="button"
                  onClick={() => setShowLeftHand((prev) => !prev)}
                  aria-pressed={showLeftHand}
                  className={`hidden h-11 items-center justify-center rounded-xl border px-3 text-xs font-bold transition-all active:scale-95 lg:flex ${
                    showLeftHand
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/12 bg-white/8 text-zinc-300 hover:bg-white/15'
                  }`}
                >
                  {showLeftHand ? 'Mano izq.' : 'Esquema'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowRightHandGuide((prev) => !prev)}
                  aria-pressed={showRightHandGuide}
                  className={`hidden h-11 items-center justify-center rounded-xl border px-3 text-xs font-bold transition-all active:scale-95 xl:flex ${
                    showRightHandGuide
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                      : 'border-white/12 bg-white/8 text-zinc-300 hover:bg-white/15'
                  }`}
                >
                  Guía der.
                </button>
              </div>
            </div>
          </section>

          {/* Tira de rasgueo encapsulada estilo tarjeta glass iOS */}
          <div className="overflow-hidden rounded-2xl border border-white/12 bg-zinc-900/70 backdrop-blur-2xl">
            <StrummingPattern
              patternId={strummingPatternId}
              onSelectPattern={setStrummingPatternId}
              currentSubdivision={currentSubdivision}
              isPlaying={isPlaying}
              isCollapsed={isStrummingCollapsed}
              onToggleCollapse={() => setIsStrummingCollapsed((prev) => !prev)}
            />
          </div>
        </div>

        {/* Vista PROGRESO */}
        {activeTab === 'progress' && (
          <ProgressBentoView
            stats={stats}
            onPracticeChord={handlePracticeChordFromProgress}
          />
        )}

        {/* Vista ENTRENO A/B */}
        {activeTab === 'drill' && (
          <ABDrillView
            isMuted={isMuted}
            onRecordSwitch={stats.recordChordChange}
            onPracticeTick={stats.recordPracticeTick}
            onOpenInStudio={handleOpenDrillInStudio}
          />
        )}

        {/* Vista BIBLIOTECA */}
        {activeTab === 'library' && (
          <LibraryView
            activeProgressionId={activeProgressionId}
            onLoadProgression={handleLoadLibraryPreset}
          />
        )}
      </main>

      {/* Dock inferior flotante estilo iOS */}
      <footer className="relative z-30 flex shrink-0 items-center justify-center px-3 pt-1 pb-2.5 sm:pb-3">
        <nav
          aria-label="Navegación principal"
          className="flex items-center gap-1.5 rounded-full border border-white/14 bg-zinc-900/80 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
        >
          {DOCK_ITEMS.map((item) => {
            const isSelected = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchTab(item.id)}
                aria-current={isSelected ? 'page' : undefined}
                className={`flex min-h-[46px] min-w-[82px] items-center justify-center gap-2 rounded-full px-4 text-xs font-extrabold transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-w-[126px] sm:text-sm ${
                  isSelected
                    ? 'bg-white text-zinc-950 shadow-[0_4px_16px_rgba(255,255,255,0.28)]'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.id === 'studio' && (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4.5 w-4.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z" />
                    <path d="m3 7 9 5 9-5" />
                    <path d="M12 22V12" />
                  </svg>
                )}
                {item.id === 'progress' && (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4.5 w-4.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="12" r="5" />
                    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                  </svg>
                )}
                {item.id === 'drill' && (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4.5 w-4.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m17 2 4 4-4 4" />
                    <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                    <path d="m7 22-4-4 4-4" />
                    <path d="M21 13v1a4 4 0 0 1-4 4H3" />
                  </svg>
                )}
                {item.id === 'library' && (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4.5 w-4.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  </svg>
                )}
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
      </footer>

      {/* Sheet modal tipo iOS Control Center */}
      <ControlCenterSheet
        isOpen={isControlCenterOpen}
        onClose={() => setIsControlCenterOpen(false)}
        cameraPresetId={activeCamera.id}
        onSelectCamera={handleSelectCamera}
        showLeftHand={showLeftHand}
        onToggleLeftHand={() => setShowLeftHand((prev) => !prev)}
        showRightHandGuide={showRightHandGuide}
        onToggleRightHandGuide={() => setShowRightHandGuide((prev) => !prev)}
        showDiagram2D={showDiagram2D}
        onToggleDiagram2D={() => setShowDiagram2D((prev) => !prev)}
        isMuted={isMuted}
        onToggleMute={toggleMute}
        pwaStatus={pwaStatus}
        onMicActivate={() => {
          if (isPlaying) {
            pause()
          }
        }}
      />
    </div>
  )
}

export default App
