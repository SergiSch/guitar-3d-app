import { CHORD_LIST } from '../data/chords'
import type { PwaStatus } from '../hooks/usePwaStatus'
import type { CameraPreset, ChordDefinition, ChordId } from '../types/guitar'

export type AppTabId = 'studio' | 'progress' | 'drill' | 'library'

export interface DynamicIslandBarProps {
  activeTab: AppTabId
  activeChord: ChordDefinition
  nextChordId: ChordId
  isPlaying: boolean
  currentBeat: number
  beatsPerChord: number
  bpm: number
  activeCamera: CameraPreset
  pwaStatus: PwaStatus
  isControlCenterOpen: boolean
  onSelectChord: (id: ChordId) => void
  onOpenControlCenter: () => void
}

export function DynamicIslandBar({
  activeTab,
  activeChord,
  nextChordId,
  isPlaying,
  currentBeat,
  beatsPerChord,
  bpm,
  activeCamera,
  pwaStatus,
  isControlCenterOpen,
  onSelectChord,
  onOpenControlCenter,
}: DynamicIslandBarProps) {
  const beatNumbers = Array.from({ length: beatsPerChord }, (_, i) => i + 1)

  const pwaDotClass =
    pwaStatus.tone === 'offline'
      ? 'bg-amber-400'
      : pwaStatus.tone === 'update'
        ? 'bg-sky-400 animate-pulse'
        : 'bg-emerald-400'

  const tabTitle: Record<AppTabId, string> = {
    studio: 'Estudio 3D',
    progress: 'Tu Progreso',
    drill: 'Entreno A/B',
    library: 'Biblioteca',
  }

  return (
    <header className="pointer-events-none relative z-30 flex shrink-0 items-center justify-center px-3 pt-2.5 pb-1.5 sm:px-5 sm:pt-3">
      {/* Única barra superior tipo Dynamic Island (sin duplicación debajo) */}
      <div className="pointer-events-auto flex w-full max-w-6xl items-center justify-between gap-2 rounded-full border border-white/12 bg-zinc-900/85 px-2.5 py-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.55)] backdrop-blur-2xl sm:gap-3 sm:px-3.5">
        {/* Izquierda: Acorde activo + "Sig: X" + Indicador de pulso */}
        <div className="flex shrink-0 items-center gap-2.5 pl-1">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br from-zinc-800 to-zinc-950 text-white shadow-inner"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4.5 w-4.5"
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

          <div className="flex items-center gap-2.5">
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-base font-black tracking-tight text-white">
                  {activeChord.id}
                </span>
                <span className="hidden text-xs font-medium text-zinc-400 md:inline">
                  {activeChord.name}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                  Sig: {nextChordId}
                </span>
              </div>
              <p className="text-[10px] font-semibold tracking-wide text-zinc-400">
                {tabTitle[activeTab]} · {bpm} BPM · {activeCamera.shortLabel}
              </p>
            </div>

            {/* Indicador de pulso 4/4 */}
            <div
              className="hidden items-center gap-1 rounded-full border border-white/10 bg-black/45 px-2.5 py-1.5 lg:flex"
              aria-label={`Pulso ${currentBeat} de ${beatsPerChord}`}
            >
              {beatNumbers.map((beat) => {
                const active = isPlaying && currentBeat === beat
                return (
                  <span
                    key={beat}
                    className={`h-2 w-2 rounded-full transition-all duration-100 ${
                      active
                        ? beat === 1
                          ? 'scale-125 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                          : 'scale-110 bg-white'
                        : beat === 1
                          ? 'bg-emerald-500/35'
                          : 'bg-zinc-700'
                    }`}
                  />
                )
              })}
            </div>
          </div>
        </div>

        {/* Centro: Selector rápido de acordes en Estudio */}
        {activeTab === 'studio' ? (
          <nav
            aria-label="Selector rápido de acordes"
            className="flex min-w-0 items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/35 p-1"
          >
            {CHORD_LIST.map((chord) => {
              const isSelected = chord.id === activeChord.id
              return (
                <button
                  key={chord.id}
                  type="button"
                  onClick={() => onSelectChord(chord.id)}
                  aria-pressed={isSelected}
                  aria-label={`Acorde ${chord.id} (${chord.name})`}
                  className={`flex min-h-[36px] min-w-[44px] shrink-0 items-center justify-center rounded-full px-2.5 text-sm font-bold tracking-tight transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-w-[50px] ${
                    isSelected
                      ? 'bg-white text-zinc-950 shadow-[0_2px_12px_rgba(255,255,255,0.28)]'
                      : 'text-zinc-300 hover:bg-white/10 hover:text-white active:scale-95'
                  }`}
                >
                  {chord.id}
                </button>
              )
            })}
          </nav>
        ) : (
          <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-black/35 px-4 py-1.5 text-xs font-semibold text-zinc-300 sm:flex">
            <span
              className="h-2 w-2 rounded-full bg-emerald-400"
              aria-hidden="true"
            />
            <span>Guitar 3D · {tabTitle[activeTab]}</span>
          </div>
        )}

        {/* Derecha: Accesos directos a Afinador y Centro de Control */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenControlCenter}
            aria-label="Abrir afinador con micrófono"
            className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-200 transition-all hover:bg-emerald-500/25 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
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
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="22" />
            </svg>
            <span className="hidden md:inline">Afinador</span>
          </button>

          <button
            type="button"
            onClick={onOpenControlCenter}
            aria-expanded={isControlCenterOpen}
            aria-haspopup="dialog"
            aria-label="Abrir Centro de Control: manos 3D, cámara y PWA"
            className={`flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              isControlCenterOpen
                ? 'border-white/50 bg-white text-zinc-950 shadow-lg'
                : 'border-white/15 bg-white/8 text-zinc-100 hover:border-white/25 hover:bg-white/14'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${pwaDotClass}`}
              title={pwaStatus.label}
              aria-hidden="true"
            />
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
              <line x1="4" y1="8" x2="20" y2="8" />
              <circle cx="9" cy="8" r="2" fill="currentColor" />
              <line x1="4" y1="16" x2="20" y2="16" />
              <circle cx="15" cy="16" r="2" fill="currentColor" />
            </svg>
            <span className="hidden sm:inline">Control</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export default DynamicIslandBar
