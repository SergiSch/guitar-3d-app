import {
  PROGRESSION_LIBRARY,
  type ProgressionPreset,
} from '../data/progressions'
import { STRUMMING_PATTERNS } from '../data/strumming'

export interface LibraryViewProps {
  activeProgressionId: string | null
  onLoadProgression: (preset: ProgressionPreset) => void
}

export function LibraryView({
  activeProgressionId,
  onLoadProgression,
}: LibraryViewProps) {
  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-3.5 overflow-y-auto px-3 py-2 sm:px-5">
      {/* Encabezado compacto */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-xl font-black tracking-tight text-white">
            Biblioteca de Progresiones
          </h2>
          <p className="text-xs text-zinc-400 sm:text-sm">
            Elige una secuencia para cargar acordes, tempo y patrón de rasgueo de un toque en el Estudio 3D
          </p>
        </div>

        <span className="rounded-full border border-white/12 bg-zinc-900/75 px-3.5 py-1.5 text-xs font-bold text-zinc-300 backdrop-blur-xl">
          {PROGRESSION_LIBRARY.length} rutinas listas
        </span>
      </div>

      {/* Grid Bento de tarjetas de progresión */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        {PROGRESSION_LIBRARY.map((preset) => {
          const isLoaded = preset.id === activeProgressionId
          const strumInfo = STRUMMING_PATTERNS.find(
            (p) => p.id === preset.strummingPatternId,
          )

          return (
            <article
              key={preset.id}
              className={`relative flex flex-col justify-between overflow-hidden rounded-[28px] border bg-zinc-900/65 p-5 shadow-xl backdrop-blur-2xl transition-all ${
                isLoaded
                  ? 'border-emerald-400/70 shadow-[0_0_32px_rgba(52,211,153,0.16)]'
                  : 'border-white/12 hover:border-white/25'
              }`}
            >
              {/* Gradiente ambiental sutil estilo tarjeta iOS */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b ${preset.accentGradient}`}
              />

              <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-white/12 bg-black/45 px-2.5 py-0.5 text-[11px] font-bold text-zinc-200">
                    {preset.genre}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      preset.difficulty === 'Principiante'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {preset.difficulty}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                    {preset.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {preset.subtitle}
                  </p>
                </div>

                {/* Secuencia visual de acordes */}
                <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-black/40 p-2.5">
                  {preset.chords.map((chordId, idx) => (
                    <div
                      key={`${preset.id}-${chordId}-${idx}`}
                      className="flex items-center gap-1.5"
                    >
                      <span className="flex min-w-[38px] items-center justify-center rounded-xl border border-white/12 bg-white/8 px-2 py-1 text-xs font-black text-white">
                        {chordId}
                      </span>
                      {idx < preset.chords.length - 1 && (
                        <span className="text-xs text-zinc-500" aria-hidden="true">
                          →
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Metadatos (tempo + rasgueo) y botón de carga de un toque */}
              <div className="relative z-10 mt-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-zinc-300">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {preset.bpm} BPM ({preset.speed}x)
                  </span>
                  <span className="rounded-lg border border-white/10 bg-black/40 px-2 py-0.5 font-semibold text-zinc-300">
                    {strumInfo?.shortLabel ?? 'Pop 4/4'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onLoadProgression(preset)}
                  className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    isLoaded
                      ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-white text-zinc-950 hover:bg-zinc-200'
                  }`}
                >
                  <span>
                    {isLoaded ? 'Abierta en Estudio · Ir ahora' : 'Cargar en Estudio'}
                  </span>
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

export default LibraryView
