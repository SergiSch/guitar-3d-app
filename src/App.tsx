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
import { CAMERA_PRESETS, CHORD_LIST, PLAYBACK_SPEEDS } from './data/chords'
import type { MusicLevelPreset } from './data/musicLevels'
import {
  PROGRESSION_LIBRARY,
  type ProgressionPreset,
} from './data/progressions'
import type { StrummingPatternId } from './data/strumming'
import { useChordPlayback } from './hooks/useChordPlayback'
import { usePracticeStats } from './hooks/usePracticeStats'
import { usePwaStatus } from './hooks/usePwaStatus'
import type { CameraPresetId, ChordId, PlaybackSpeed } from './types/guitar'

const GuitarNeck3D = lazy(() => import('./components/GuitarNeck3D'))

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
  const [showLeftHand, setShowLeftHand] = useState<boolean>(true)
  const [showRightHandGuide, setShowRightHandGuide] = useState<boolean>(false)
  const [activeProgressionId, setActiveProgressionId] = useState<string | null>(
    PROGRESSION_LIBRARY[0].id,
  )

  const stats = usePracticeStats()
  const pwaStatus = usePwaStatus()
  const playback = useChordPlayback({
    strummingPatternId,
    onChordTransition: stats.recordChordChange,
  })

  const {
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
    volume,
    togglePlay,
    pause,
    setSpeed,
    setVolume,
    selectChord,
    loadProgression,
    toggleMute,
    reset,
  } = playback

  const activeCamera = CAMERA_PRESETS[cameraIndex]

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
    loadProgression(preset.chords, {
      speed: preset.speed,
      baseBpm: 80,
      barsPerChord: 1,
    })
    setStrummingPatternId(preset.strummingPatternId)
    setActiveProgressionId(preset.id)
    setActiveTab('studio')
  }

  const handleLoadMusicLevelPreset = (preset: MusicLevelPreset) => {
    loadProgression(preset.chords, {
      speed: 1,
      baseBpm: preset.baseBpm,
      barsPerChord: preset.barsPerChord,
    })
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
        paddingTop: 'env(safe-area-inset-top)',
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

      {/* Única barra superior tipo Dynamic Island */}
      <DynamicIslandBar
        activeTab={activeTab}
        activeChord={activeChord}
        nextChordId={nextChordId}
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

      {/* Área principal de contenido */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col px-3 py-1 sm:px-5">
        {/* Vista ESTUDIO: Visor 3D despejado + ChordDiagram2D en esquina segura + barra flotante única de práctica */}
        <div
          className={`min-h-0 flex-1 flex-col gap-2.5 ${
            activeTab === 'studio' ? 'flex' : 'hidden'
          }`}
        >
          {/* Contenedor a pantalla completa del visor 3D (sin barras superiores duplicadas) */}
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

            {/* Panel flotante ChordDiagram2D con márgenes seguros (p-4) y leyenda integrada 1–4 */}
            {showDiagram2D && (
              <div className="pointer-events-none absolute top-0 right-0 z-20 p-4 sm:p-5">
                <ChordDiagram2D
                  chord={activeChord}
                  onClose={() => setShowDiagram2D(false)}
                  showLegend
                />
              </div>
            )}
          </section>

          {/* Elemento flotante inferior #1: Controles de reproducción + toggles + tira de rasgueo sin duplicar */}
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 rounded-3xl border border-white/12 bg-zinc-900/82 px-3 py-2 shadow-[0_12px_36px_rgba(0,0,0,0.55)] backdrop-blur-2xl lg:flex-nowrap">
            {/* Controles de reproducción, cámara y toggles 2D / Mano / Guía */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                aria-pressed={isPlaying}
                className={`flex h-11 min-w-[96px] items-center justify-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold transition-all active:scale-95 ${
                  isPlaying
                    ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                    : 'bg-emerald-400 text-zinc-950 hover:bg-emerald-300'
                }`}
              >
                {isPlaying ? (
                  <>
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4 fill-current"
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
                      className="h-4 w-4 fill-current"
                      aria-hidden="true"
                    >
                      <path d="M6.5 4.8a1 1 0 0 1 1.52-.85l11.2 7.2a1 1 0 0 1 0 1.7l-11.2 7.2a1 1 0 0 1-1.52-.85V4.8Z" />
                    </svg>
                    <span>Play</span>
                  </>
                )}
              </button>

              <div
                role="group"
                aria-label="Velocidad de práctica"
                className="flex h-11 items-center gap-0.5 rounded-2xl border border-white/10 bg-black/45 p-1"
              >
                {PLAYBACK_SPEEDS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSpeed(option)}
                    aria-pressed={speed === option}
                    className={`flex h-full min-w-[46px] items-center justify-center rounded-xl px-2 text-xs font-extrabold transition-all ${
                      speed === option
                        ? 'bg-white text-zinc-950 shadow-sm'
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
                title="Reiniciar progresión"
                className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-white/8 px-3 text-xs font-bold text-zinc-200 transition-all hover:bg-white/15 active:scale-95"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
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
                <span className="hidden xl:inline">Reiniciar</span>
              </button>

              <button
                type="button"
                onClick={handleCycleCamera}
                aria-label={`Cambiar cámara. Actual: ${activeCamera.label}`}
                title={`Vista: ${activeCamera.label}`}
                className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-white/8 px-3 text-xs font-bold text-zinc-100 transition-all hover:bg-white/15 active:scale-95"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 text-zinc-300"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                <span>{activeCamera.shortLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowDiagram2D((prev) => !prev)}
                aria-pressed={showDiagram2D}
                className={`flex h-11 items-center justify-center rounded-2xl border px-3 text-xs font-extrabold transition-all active:scale-95 ${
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
                className={`flex h-11 items-center justify-center rounded-2xl border px-3 text-xs font-bold transition-all active:scale-95 ${
                  showLeftHand
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/12 bg-white/8 text-zinc-300 hover:bg-white/15'
                }`}
              >
                {showLeftHand ? 'Mano' : 'Esquema'}
              </button>

              <button
                type="button"
                onClick={() => setShowRightHandGuide((prev) => !prev)}
                aria-pressed={showRightHandGuide}
                className={`flex h-11 items-center justify-center rounded-2xl border px-3 text-xs font-bold transition-all active:scale-95 ${
                  showRightHandGuide
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                    : 'border-white/12 bg-white/8 text-zinc-300 hover:bg-white/15'
                }`}
              >
                Guía
              </button>
            </div>

            <div
              className="hidden h-7 w-px bg-white/12 lg:block"
              aria-hidden="true"
            />

            {/* Tira compacta de rasgueo integrada sin duplicar el selector */}
            <StrummingPattern
              variant="inline"
              patternId={strummingPatternId}
              onSelectPattern={setStrummingPatternId}
              currentSubdivision={currentSubdivision}
              isPlaying={isPlaying}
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
            chordMastery={stats.chordMastery}
            todayChords={stats.todayChords}
            onLoadProgression={handleLoadLibraryPreset}
            onLoadLevelPreset={handleLoadMusicLevelPreset}
          />
        )}
      </main>

      {/* Elemento flotante inferior #2: Cápsula de navegación centrada */}
      <footer className="relative z-30 flex shrink-0 items-center justify-center px-3 pt-1.5 pb-2.5 sm:pb-3">
        <nav
          aria-label="Navegación principal"
          className="flex items-center gap-1.5 rounded-full border border-white/14 bg-zinc-900/85 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
        >
          {DOCK_ITEMS.map((item) => {
            const isSelected = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchTab(item.id)}
                aria-current={isSelected ? 'page' : undefined}
                className={`flex min-h-[44px] min-w-[82px] items-center justify-center gap-2 rounded-full px-4 text-xs font-extrabold transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-w-[124px] sm:text-sm ${
                  isSelected
                    ? 'bg-white text-zinc-950 shadow-[0_4px_16px_rgba(255,255,255,0.28)]'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.id === 'studio' && (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4 shrink-0"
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
                    className="h-4 w-4 shrink-0"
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
                    className="h-4 w-4 shrink-0"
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
                    className="h-4 w-4 shrink-0"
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
        volume={volume}
        onChangeVolume={setVolume}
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
