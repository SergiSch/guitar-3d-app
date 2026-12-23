import {
  STRUMMING_PATTERNS,
  type StrummingPatternId,
} from '../data/strumming'

export interface StrummingPatternProps {
  patternId: StrummingPatternId
  onSelectPattern: (id: StrummingPatternId) => void
  currentSubdivision: number
  isPlaying: boolean
  isCollapsed?: boolean
  onToggleCollapse?: () => void
  variant?: 'bar' | 'inline'
}

export function StrummingPattern({
  patternId,
  onSelectPattern,
  currentSubdivision,
  isPlaying,
  isCollapsed = false,
  onToggleCollapse,
  variant = 'bar',
}: StrummingPatternProps) {
  const activeIndex = Math.max(
    0,
    STRUMMING_PATTERNS.findIndex((p) => p.id === patternId),
  )
  const activePattern = STRUMMING_PATTERNS[activeIndex]

  const handleCyclePattern = () => {
    const next =
      STRUMMING_PATTERNS[(activeIndex + 1) % STRUMMING_PATTERNS.length]
    onSelectPattern(next.id)
  }

  // Modo compacto integrado en la barra flotante de Estudio (sin duplicar selectores ni etiquetas)
  if (variant === 'inline') {
    return (
      <div
        aria-label={`Patrón de rasgueo: ${activePattern.name}`}
        className="flex items-center gap-2"
      >
        <button
          type="button"
          onClick={handleCyclePattern}
          title={`${activePattern.name} — Pulsa para cambiar patrón`}
          aria-label={`Patrón de rasgueo ${activePattern.shortLabel}. Pulsa para cambiar`}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-white/12 bg-white/8 px-2.5 text-xs font-extrabold text-zinc-100 transition-all hover:bg-white/15 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span className="text-emerald-300" aria-hidden="true">
            ⇅
          </span>
          <span>{activePattern.shortLabel}</span>
        </button>

        <div
          className="flex items-center gap-1"
          aria-label={`Secuencia de flechas: ${activePattern.notation}`}
        >
          {activePattern.steps.map((step, index) => {
            const isCurrentStep = isPlaying && currentSubdivision === index
            const isDown = step.action === 'down'
            const isUp = step.action === 'up'
            const symbol = isDown ? '↓' : isUp ? '↑' : '·'

            const cellStyle = isCurrentStep
              ? isDown
                ? 'scale-110 border-emerald-400 bg-emerald-400 text-zinc-950 shadow-[0_0_12px_rgba(52,211,153,0.75)]'
                : isUp
                  ? 'scale-110 border-sky-400 bg-sky-400 text-zinc-950 shadow-[0_0_12px_rgba(56,189,248,0.75)]'
                  : 'scale-105 border-zinc-400 bg-zinc-700 text-zinc-100'
              : isDown
                ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                : isUp
                  ? 'border-sky-500/35 bg-sky-500/12 text-sky-300'
                  : 'border-white/8 bg-black/40 text-zinc-600'

            return (
              <div
                key={`${activePattern.id}-${index}`}
                className="flex flex-col items-center"
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border text-sm font-black leading-none transition-all duration-75 ${cellStyle}`}
                >
                  {symbol}
                </span>
                <span
                  className={`mt-0.5 text-[9px] font-bold leading-none ${
                    isCurrentStep
                      ? 'text-white'
                      : step.beatLabel === '&'
                        ? 'text-zinc-600'
                        : 'text-zinc-400'
                  }`}
                >
                  {step.beatLabel}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  if (isCollapsed) {
    return (
      <section
        aria-label="Patrón de rasgueo contraído"
        className="flex shrink-0 items-center justify-between gap-2 border-t border-zinc-800/80 bg-zinc-900/50 px-3 py-1 sm:px-5"
      >
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span className="font-bold tracking-wide text-zinc-300 uppercase">
            Rasgueo:
          </span>
          <span className="font-semibold text-zinc-200">
            {activePattern.name}
          </span>
        </div>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={false}
            className="flex min-h-[30px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 text-xs font-bold text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800"
          >
            <span>Mostrar rasgueo</span>
          </button>
        )}
      </section>
    )
  }

  return (
    <section
      aria-label={`Patrón de rasgueo: ${activePattern.name}`}
      className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 bg-zinc-900/60 px-3 py-1.5 sm:px-5 lg:flex-nowrap"
    >
      <div className="flex items-center gap-1.5">
        <span className="hidden text-xs font-semibold tracking-wide text-zinc-400 uppercase md:inline">
          Rasgueo
        </span>
        <div
          role="group"
          aria-label="Seleccionar patrón de rasgueo"
          className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950/80 p-1"
        >
          {STRUMMING_PATTERNS.map((pattern) => {
            const isSelected = pattern.id === activePattern.id
            return (
              <button
                key={pattern.id}
                type="button"
                onClick={() => onSelectPattern(pattern.id)}
                aria-pressed={isSelected}
                title={`${pattern.name} — ${pattern.description}`}
                className={`flex min-h-[32px] items-center justify-center rounded-lg px-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100 ${
                  isSelected
                    ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                }`}
              >
                {pattern.shortLabel}
              </button>
            )
          })}
        </div>
      </div>

      <div
        className="flex items-center gap-1 sm:gap-1.5"
        aria-label={`Secuencia de flechas: ${activePattern.notation}`}
      >
        {activePattern.steps.map((step, index) => {
          const isCurrentStep = isPlaying && currentSubdivision === index
          const isDown = step.action === 'down'
          const isUp = step.action === 'up'
          const symbol = isDown ? '↓' : isUp ? '↑' : '·'

          const cellStyle = isCurrentStep
            ? isDown
              ? 'scale-110 border-emerald-400 bg-emerald-400 text-zinc-950 shadow-[0_0_14px_rgba(52,211,153,0.7)]'
              : isUp
                ? 'scale-110 border-sky-400 bg-sky-400 text-zinc-950 shadow-[0_0_14px_rgba(56,189,248,0.7)]'
                : 'scale-105 border-zinc-400 bg-zinc-700 text-zinc-100'
            : isDown
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
              : isUp
                ? 'border-sky-500/35 bg-sky-500/10 text-sky-300'
                : 'border-zinc-800 bg-zinc-950/60 text-zinc-600'

          return (
            <div
              key={`${activePattern.id}-${index}`}
              className="flex flex-col items-center"
            >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base font-black leading-none transition-all duration-75 sm:w-9 sm:text-lg ${cellStyle}`}
              >
                {symbol}
              </span>
              <span
                className={`mt-0.5 text-[10px] font-bold leading-none ${
                  isCurrentStep
                    ? 'text-zinc-100'
                    : step.beatLabel === '&'
                      ? 'text-zinc-600'
                      : 'text-zinc-400'
                }`}
              >
                {step.beatLabel}
              </span>
            </div>
          )
        })}
      </div>

      {onToggleCollapse && (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={true}
          aria-label="Contraer tira de rasgueo"
          title="Contraer tira de rasgueo"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-100"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
      )}
    </section>
  )
}

export default StrummingPattern
