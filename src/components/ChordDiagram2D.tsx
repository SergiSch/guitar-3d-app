import { FINGER_NUMBERS, FINGER_PALETTE } from '../data/chords'
import type { ChordDefinition, StringNumber } from '../types/guitar'

export interface ChordDiagram2DProps {
  chord: ChordDefinition
  onClose?: () => void
  showLegend?: boolean
}

// Orden visual clásico de caja de acordes: de izquierda (6ª Mi grave) a derecha (1ª Mi aguda)
const STRINGS_LEFT_TO_RIGHT: readonly {
  number: StringNumber
  note: string
  strokeWidth: number
}[] = [
  { number: 6, note: 'E', strokeWidth: 2.6 },
  { number: 5, note: 'A', strokeWidth: 2.2 },
  { number: 4, note: 'D', strokeWidth: 1.9 },
  { number: 3, note: 'G', strokeWidth: 1.6 },
  { number: 2, note: 'B', strokeWidth: 1.3 },
  { number: 1, note: 'e', strokeWidth: 1.05 },
] as const

const FRET_ROWS = 4
const SVG_WIDTH = 176
const SVG_HEIGHT = 186
const GRID_LEFT = 28
const GRID_RIGHT = 152
const GRID_TOP = 36
const FRET_HEIGHT = 30
const GRID_BOTTOM = GRID_TOP + FRET_ROWS * FRET_HEIGHT
const STRING_STEP = (GRID_RIGHT - GRID_LEFT) / 5

function getStringX(stringNumber: StringNumber): number {
  const colIndex = 6 - stringNumber
  return GRID_LEFT + colIndex * STRING_STEP
}

function getFretY(fret: number): number {
  return GRID_TOP + (fret - 0.5) * FRET_HEIGHT
}

export function ChordDiagram2D({
  chord,
  onClose,
  showLegend = true,
}: ChordDiagram2DProps) {
  const fretLines = Array.from({ length: FRET_ROWS + 1 }, (_, idx) => idx)
  const activeFingers = new Set(chord.fingers.map((f) => f.finger))

  return (
    <aside
      aria-label={`Diagrama 2D del acorde ${chord.id} (${chord.name})`}
      className="pointer-events-auto flex w-[192px] flex-col rounded-3xl border border-white/14 bg-zinc-950/88 p-3.5 shadow-[0_14px_40px_rgba(0,0,0,0.6)] backdrop-blur-2xl sm:w-[206px]"
    >
      {/* Cabecera compacta */}
      <div className="mb-1 flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-baseline gap-1.5">
          <span className="text-base font-black tracking-tight text-white">
            {chord.id}
          </span>
          <span className="text-[11px] font-medium text-zinc-400">
            {chord.name}
          </span>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Ocultar diagrama 2D"
            title="Ocultar diagrama 2D"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
      </div>

      {/* Caja de acordes clásica en SVG */}
      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        className="h-auto w-full select-none"
        role="img"
        aria-label={`Digitación de ${chord.id}: ${chord.fingers
          .map((f) => `dedo ${f.finger} cuerda ${f.string} traste ${f.fret}`)
          .join(', ')}`}
      >
        <rect
          x={GRID_LEFT}
          y={GRID_TOP}
          width={GRID_RIGHT - GRID_LEFT}
          height={GRID_BOTTOM - GRID_TOP}
          rx={4}
          fill="#141418"
        />

        {fretLines.map((row) => {
          const y = GRID_TOP + row * FRET_HEIGHT
          if (row === 0) return null
          return (
            <line
              key={`fret-${row}`}
              x1={GRID_LEFT}
              y1={y}
              x2={GRID_RIGHT}
              y2={y}
              stroke="#52525b"
              strokeWidth={1.5}
            />
          )
        })}

        {[1, 2, 3, 4].map((fretNum) => (
          <text
            key={`fret-label-${fretNum}`}
            x={14}
            y={getFretY(fretNum) + 3.5}
            textAnchor="middle"
            fill="#71717a"
            fontSize="10"
            fontWeight="700"
          >
            {fretNum}
          </text>
        ))}

        {STRINGS_LEFT_TO_RIGHT.map((str) => {
          const x = getStringX(str.number)
          const isMuted = chord.mutedStrings.includes(str.number)
          return (
            <g key={`string-${str.number}`}>
              <line
                x1={x}
                y1={GRID_TOP}
                x2={x}
                y2={GRID_BOTTOM}
                stroke={isMuted ? '#3f3f46' : '#a1a1aa'}
                strokeWidth={str.strokeWidth}
              />
              <text
                x={x}
                y={GRID_BOTTOM + 16}
                textAnchor="middle"
                fill={isMuted ? '#52525b' : '#a1a1aa'}
                fontSize="10.5"
                fontWeight="700"
              >
                {str.note}
              </text>
            </g>
          )
        })}

        {/* Barra de cejilla (nut) más gruesa */}
        <rect
          x={GRID_LEFT - 1.5}
          y={GRID_TOP - 4}
          width={GRID_RIGHT - GRID_LEFT + 3}
          height={6.5}
          rx={2}
          fill="#f4f4f5"
        />

        {/* Indicadores superiores O / X */}
        {STRINGS_LEFT_TO_RIGHT.map((str) => {
          const x = getStringX(str.number)
          const y = 16
          if (chord.openStrings.includes(str.number)) {
            return (
              <circle
                key={`open-${str.number}`}
                cx={x}
                cy={y}
                r={5.8}
                fill="none"
                stroke="#4ade80"
                strokeWidth={2.2}
              />
            )
          }
          if (chord.mutedStrings.includes(str.number)) {
            return (
              <g
                key={`muted-${str.number}`}
                stroke="#f87171"
                strokeWidth={2.3}
                strokeLinecap="round"
              >
                <line x1={x - 4.8} y1={y - 4.8} x2={x + 4.8} y2={y + 4.8} />
                <line x1={x + 4.8} y1={y - 4.8} x2={x - 4.8} y2={y + 4.8} />
              </g>
            )
          }
          return null
        })}

        {/* Círculos de dedos con la paleta fija */}
        {chord.fingers.map((placement) => {
          const cx = getStringX(placement.string)
          const cy = getFretY(placement.fret)
          const spec = FINGER_PALETTE[placement.finger]

          return (
            <g
              key={`finger-${placement.finger}-${placement.string}-${placement.fret}`}
            >
              <circle
                cx={cx}
                cy={cy}
                r={10.2}
                fill={spec.hex}
                stroke="#fafafa"
                strokeWidth={1.6}
              />
              <text
                x={cx}
                y={cy + 3.8}
                textAnchor="middle"
                fill="#09090b"
                fontSize="11.5"
                fontWeight="900"
              >
                {placement.finger}
              </text>
            </g>
          )
        })}
      </svg>

      {/* Leyenda compacta integrada de dedos 1–4 */}
      {showLegend && (
        <div
          aria-label="Leyenda de dedos"
          className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1 border-t border-white/10 pt-2 text-[10px]"
        >
          {FINGER_NUMBERS.map((num) => {
            const spec = FINGER_PALETTE[num]
            const isUsed = activeFingers.has(num)
            return (
              <span
                key={num}
                className={`inline-flex items-center gap-1.5 transition-opacity ${
                  isUsed ? 'opacity-100' : 'opacity-40'
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${spec.bgClass}`}
                  aria-hidden="true"
                />
                <span className="truncate font-semibold text-zinc-200">
                  {num} {spec.label}
                </span>
              </span>
            )
          })}
        </div>
      )}
    </aside>
  )
}

export default ChordDiagram2D
