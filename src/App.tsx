import { useEffect, useState } from 'react'
import { GuitarNeck3D } from './components/GuitarNeck3D'
import {
  CAMERA_PRESETS,
  CHORD_LIST,
  CHORDS,
  FINGER_NUMBERS,
  FINGER_PALETTE,
  PLAYBACK_SPEEDS,
  STRING_TUNING,
} from './data/chords'
import { usePwaStatus } from './hooks/usePwaStatus'
import type { ChordId, PlaybackSpeed, StringNumber } from './types/guitar'

const ALL_STRINGS: readonly StringNumber[] = [6, 5, 4, 3, 2, 1]

export function App() {
  const [selectedChordId, setSelectedChordId] = useState<ChordId>('Em')
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [speed, setSpeed] = useState<PlaybackSpeed>(1)
  const [cameraIndex, setCameraIndex] = useState<number>(0)

  const pwaStatus = usePwaStatus()
  const activeChord = CHORDS[selectedChordId]
  const activeCamera = CAMERA_PRESETS[cameraIndex]

  const handleCycleCamera = () => {
    setCameraIndex((prev) => (prev + 1) % CAMERA_PRESETS.length)
  }

  const handleTogglePlayback = () => {
    setIsPlaying((prev) => !prev)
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
        setIsPlaying((prev) => !prev)
        return
      }

      if (event.key.toLowerCase() === 'c') {
        setCameraIndex((prev) => (prev + 1) % CAMERA_PRESETS.length)
        return
      }

      const chordIdx = Number(event.key) - 1
      if (chordIdx >= 0 && chordIdx < CHORD_LIST.length) {
        setSelectedChordId(CHORD_LIST[chordIdx].id)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const pwaDotClass =
    pwaStatus.tone === 'offline'
      ? 'bg-amber-400'
      : pwaStatus.tone === 'update'
        ? 'bg-sky-400 animate-pulse'
        : 'bg-emerald-400'

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-zinc-950 text-zinc-50 select-none">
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
            <p className="text-xs text-zinc-400">Acústica · Estudio Visual</p>
          </div>
        </div>

        {/* Selector táctil de acordes */}
        <nav
          aria-label="Selector de acordes"
          className="flex min-w-0 items-center gap-1 overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/90 p-1"
        >
          {CHORD_LIST.map((chord) => {
            const isSelected = chord.id === selectedChordId
            return (
              <button
                key={chord.id}
                type="button"
                onClick={() => setSelectedChordId(chord.id)}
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

        {/* Estado de vista y PWA */}
        <div className="flex shrink-0 items-center gap-2">
          <div
            className="hidden items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 lg:flex"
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

      {/* Área central: Visor 3D interactivo del mástil */}
      <main className="flex min-h-0 flex-1 p-2.5 sm:p-4">
        <section
          aria-label="Visor 3D del mástil"
          className="relative flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
        >
          {/* Escena 3D interactiva a pantalla completa dentro del área central */}
          <div className="absolute inset-0">
            <GuitarNeck3D
              chord={activeChord}
              cameraPreset={activeCamera.id}
              isPlaying={isPlaying}
              speed={speed}
            />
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
                  {activeCamera.label} · {isPlaying ? `Reproduciendo ${speed}x` : `Pausa ${speed}x`}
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

            <div className="hidden rounded-xl border border-zinc-800/90 bg-zinc-950/75 px-3 py-1.5 text-xs text-zinc-400 backdrop-blur-sm lg:block">
              Arrastra para rotar · Pellizca o rueda para zoom
            </div>
          </div>
        </section>
      </main>

      {/* Barra inferior táctil con controles grandes */}
      <footer className="shrink-0 border-t border-zinc-800 bg-zinc-950/95 px-3 py-2.5 sm:px-5 sm:py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          {/* Play / Pausa */}
          <button
            type="button"
            onClick={handleTogglePlayback}
            aria-pressed={isPlaying}
            className={`flex h-14 min-w-[144px] items-center justify-center gap-2.5 rounded-2xl px-5 text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-w-[184px] sm:px-6 sm:text-lg ${
              isPlaying
                ? 'border border-amber-400/70 bg-amber-400 text-zinc-950 hover:bg-amber-300 active:bg-amber-500 focus-visible:outline-amber-300'
                : 'border border-emerald-400/70 bg-emerald-500 text-zinc-950 hover:bg-emerald-400 active:bg-emerald-600 focus-visible:outline-emerald-300'
            }`}
          >
            {isPlaying ? (
              <>
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6 fill-current"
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
                  className="h-6 w-6 fill-current"
                  aria-hidden="true"
                >
                  <path d="M6.5 4.8a1 1 0 0 1 1.52-.85l11.2 7.2a1 1 0 0 1 0 1.7l-11.2 7.2a1 1 0 0 1-1.52-.85V4.8Z" />
                </svg>
                <span>Play</span>
              </>
            )}
          </button>

          {/* Selector táctil de velocidad 0.5x / 0.75x / 1x */}
          <div
            role="group"
            aria-label="Velocidad de reproducción"
            className="flex h-14 items-center gap-1 rounded-2xl border border-zinc-800 bg-zinc-900 p-1.5"
          >
            <span className="hidden px-2.5 text-xs font-semibold tracking-wide text-zinc-400 uppercase md:inline">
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
                  className={`flex h-full min-w-[64px] items-center justify-center rounded-xl px-3 text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 sm:min-w-[78px] ${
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

          {/* Botón táctil para cambiar cámara */}
          <button
            type="button"
            onClick={handleCycleCamera}
            aria-label={`Cambiar cámara. Vista actual: ${activeCamera.label}`}
            className="flex h-14 min-w-[164px] items-center justify-center gap-2.5 rounded-2xl border border-zinc-700 bg-zinc-900 px-4 text-base font-bold text-zinc-50 transition-colors hover:border-zinc-500 hover:bg-zinc-800 active:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 sm:min-w-[236px] sm:px-5"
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
            <span className="rounded-lg bg-zinc-800 px-2.5 py-0.5 text-sm font-bold text-zinc-100">
              {activeCamera.label}
            </span>
          </button>
        </div>
      </footer>
    </div>
  )
}

export default App
