import { CHORD_LIST, FINGER_PALETTE } from '../data/chords'
import {
  DAILY_CHANGES_GOAL,
  DAILY_CHORDS_GOAL,
  DAILY_MINUTES_GOAL,
  type PracticeStatsApi,
} from '../hooks/usePracticeStats'
import type { ChordId } from '../types/guitar'

export interface ProgressBentoViewProps {
  stats: PracticeStatsApi
  onPracticeChord: (chordId: ChordId) => void
}

const WEEK_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const

interface RingSpec {
  radius: number
  progress: number
  color: string
  trackColor: string
}

function ActivityRingsSvg({ rings }: { rings: readonly RingSpec[] }) {
  const size = 168
  const center = size / 2
  const strokeWidth = 14

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-36 w-36 shrink-0 sm:h-40 sm:w-40"
      role="img"
      aria-label="Anillos de meta diaria"
    >
      <g transform={`rotate(-90 ${center} ${center})`}>
        {rings.map((ring) => {
          const circumference = 2 * Math.PI * ring.radius
          const clamped = Math.max(0.05, Math.min(1, ring.progress))
          const dashOffset = circumference * (1 - clamped)

          return (
            <g key={ring.radius}>
              <circle
                cx={center}
                cy={center}
                r={ring.radius}
                fill="none"
                stroke={ring.trackColor}
                strokeWidth={strokeWidth}
              />
              <circle
                cx={center}
                cy={center}
                r={ring.radius}
                fill="none"
                stroke={ring.color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </g>
          )
        })}
      </g>
    </svg>
  )
}

export function ProgressBentoView({
  stats,
  onPracticeChord,
}: ProgressBentoViewProps) {
  const minutesProgress = stats.todayMinutes / DAILY_MINUTES_GOAL
  const changesProgress = stats.todayChanges / DAILY_CHANGES_GOAL
  const chordsProgress = stats.todayChordsCount / DAILY_CHORDS_GOAL

  const rings: readonly RingSpec[] = [
    {
      radius: 68,
      progress: minutesProgress,
      color: '#fb7185',
      trackColor: 'rgba(251, 113, 133, 0.16)',
    },
    {
      radius: 50,
      progress: changesProgress,
      color: '#34d399',
      trackColor: 'rgba(52, 211, 153, 0.16)',
    },
    {
      radius: 32,
      progress: chordsProgress,
      color: '#38bdf8',
      trackColor: 'rgba(56, 189, 248, 0.16)',
    },
  ]

  const avgMastery = Math.round(
    CHORD_LIST.reduce(
      (sum, chord) => sum + (stats.chordMastery[chord.id] ?? 0),
      0,
    ) / CHORD_LIST.length,
  )

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-3.5 overflow-y-auto px-3 py-2 sm:px-5">
      {/* Fila superior Bento: Anillos de actividad + Racha + Resumen de minutos */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Tarjeta Activity Rings */}
        <section className="flex items-center justify-between gap-4 rounded-[28px] border border-white/12 bg-zinc-900/65 p-5 shadow-xl backdrop-blur-2xl lg:col-span-6">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-bold tracking-wide text-zinc-400 uppercase">
                Meta Diaria
              </p>
              <h2 className="text-xl font-black tracking-tight text-white">
                Anillos de Práctica
              </h2>
            </div>

            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-full bg-rose-400" />
                <span className="text-zinc-300">Tiempo:</span>
                <span className="font-extrabold text-rose-300 tabular-nums">
                  {stats.todayMinutes} / {DAILY_MINUTES_GOAL} min
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-full bg-emerald-400" />
                <span className="text-zinc-300">Cambios:</span>
                <span className="font-extrabold text-emerald-300 tabular-nums">
                  {stats.todayChanges} / {DAILY_CHANGES_GOAL}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-full bg-sky-400" />
                <span className="text-zinc-300">Acordes hoy:</span>
                <span className="font-extrabold text-sky-300 tabular-nums">
                  {stats.todayChordsCount} / {DAILY_CHORDS_GOAL}
                </span>
              </div>
            </div>
          </div>

          <ActivityRingsSvg rings={rings} />
        </section>

        {/* Tarjeta Racha */}
        <section className="flex flex-col justify-between rounded-[28px] border border-white/12 bg-gradient-to-br from-amber-500/15 via-zinc-900/75 to-zinc-900/65 p-5 shadow-xl backdrop-blur-2xl lg:col-span-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-amber-200/80 uppercase">
              Racha Actual
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/20 text-amber-300">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12.3 2.2c.4 3.4-1.8 5.2-3 6.8-1 1.4-1.5 2.7-1.5 4.2a4.7 4.7 0 0 0 9.4 0c0-2.6-1.5-4.7-2.6-6.2-.3 1.4-1 2.2-2.1 2.7.5-2.6.8-5.1-.2-7.5Z" />
              </svg>
            </span>
          </div>

          <div className="my-2">
            <p className="text-4xl font-black tracking-tight text-white tabular-nums">
              {stats.streakDays}
              <span className="ml-1.5 text-base font-bold text-zinc-400">
                {stats.streakDays === 1 ? 'día' : 'días'}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-zinc-400">
              Constancia semanal activa
            </p>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {WEEK_LABELS.map((day, index) => {
              const active = stats.weekActivity[index]
              return (
                <div
                  key={day}
                  className={`flex h-8 flex-col items-center justify-center rounded-xl text-[11px] font-bold ${
                    active
                      ? 'border border-amber-400/50 bg-amber-400/20 text-amber-200'
                      : 'border border-white/5 bg-black/30 text-zinc-500'
                  }`}
                >
                  {day}
                </div>
              )
            })}
          </div>
        </section>

        {/* Tarjeta Minutos & Dominio Global */}
        <section className="flex flex-col justify-between rounded-[28px] border border-white/12 bg-zinc-900/65 p-5 shadow-xl backdrop-blur-2xl lg:col-span-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-zinc-400 uppercase">
              Minutos Hoy
            </span>
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              {avgMastery}% global
            </span>
          </div>

          <div>
            <p className="text-4xl font-black tracking-tight text-white tabular-nums">
              {stats.todayMinutes}
              <span className="ml-1.5 text-base font-bold text-zinc-400">
                min
              </span>
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {stats.todayChanges} transiciones registradas hoy
            </p>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/50">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-400 via-emerald-400 to-sky-400 transition-all duration-500"
              style={{ width: `${Math.min(100, Math.round(minutesProgress * 100))}%` }}
            />
          </div>
        </section>
      </div>

      {/* Fila inferior Bento: Dominio por acorde (Em, Am, E, D, G, C) */}
      <section className="flex-1 rounded-[28px] border border-white/12 bg-zinc-900/65 p-5 shadow-xl backdrop-blur-2xl">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold tracking-tight text-white">
              Dominio por Acorde
            </h3>
            <p className="text-xs text-zinc-400">
              Toca cualquier acorde para abrirlo directamente en el Estudio 3D
            </p>
          </div>
          <span className="rounded-full border border-white/10 bg-black/40 px-3 py-1 text-xs font-semibold text-zinc-300">
            6 acordes abiertos esenciales
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CHORD_LIST.map((chord) => {
            const mastery = stats.chordMastery[chord.id] ?? 0
            const uniqueFingers = Array.from(
              new Set(chord.fingers.map((f) => f.finger)),
            ).sort((a, b) => a - b)

            return (
              <button
                key={chord.id}
                type="button"
                onClick={() => onPracticeChord(chord.id)}
                className="group flex min-h-[138px] flex-col justify-between rounded-3xl border border-white/10 bg-black/35 p-4 text-left transition-all hover:border-white/25 hover:bg-white/8 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-2xl font-black tracking-tight text-white">
                      {chord.id}
                    </span>
                    <p className="text-xs font-medium text-zinc-400">
                      {chord.name}
                    </p>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs font-extrabold text-emerald-300 tabular-nums">
                    {mastery}%
                  </span>
                </div>

                {/* Colores de dedos usados en el acorde */}
                <div className="flex items-center gap-1.5">
                  {uniqueFingers.map((finger) => (
                    <span
                      key={finger}
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-zinc-950 ${FINGER_PALETTE[finger].bgClass}`}
                    >
                      {finger}
                    </span>
                  ))}
                </div>

                {/* Barra de dominio */}
                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-500 group-hover:bg-emerald-300"
                      style={{ width: `${mastery}%` }}
                    />
                  </div>
                  <p className="text-[10px] font-semibold text-zinc-500 group-hover:text-zinc-300">
                    Practicar en 3D →
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default ProgressBentoView
