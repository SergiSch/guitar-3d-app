import { useState } from 'react'
import {
  CHORD_COVERED_MASTERY_THRESHOLD,
  MUSIC_LEVEL_PRESETS,
  MUSIC_LEVELS,
  type MusicLevelNumber,
  type MusicLevelPreset,
} from '../data/musicLevels'
import {
  PROGRESSION_LIBRARY,
  type ProgressionPreset,
} from '../data/progressions'
import { STRUMMING_PATTERNS } from '../data/strumming'
import type { ChordId } from '../types/guitar'

export type LevelFilter = 'all' | MusicLevelNumber

export interface LibraryViewProps {
  activeProgressionId: string | null
  chordMastery: Readonly<Record<ChordId, number>>
  todayChords: readonly ChordId[]
  onLoadProgression: (preset: ProgressionPreset) => void
  onLoadLevelPreset: (preset: MusicLevelPreset) => void
}

function getChordCoverage(
  chords: readonly ChordId[],
  chordMastery: Readonly<Record<ChordId, number>>,
  todayChords: readonly ChordId[],
): {
  uniqueChords: ChordId[]
  coveredSet: Set<ChordId>
  coveredCount: number
  allCovered: boolean
} {
  const uniqueChords = Array.from(new Set(chords))
  const coveredSet = new Set<ChordId>()

  for (const id of uniqueChords) {
    const mastery = chordMastery[id] ?? 0
    if (
      mastery >= CHORD_COVERED_MASTERY_THRESHOLD ||
      todayChords.includes(id)
    ) {
      coveredSet.add(id)
    }
  }

  return {
    uniqueChords,
    coveredSet,
    coveredCount: coveredSet.size,
    allCovered: coveredSet.size === uniqueChords.length,
  }
}

export function LibraryView({
  activeProgressionId,
  chordMastery,
  todayChords,
  onLoadProgression,
  onLoadLevelPreset,
}: LibraryViewProps) {
  const [selectedLevel, setSelectedLevel] = useState<LevelFilter>('all')

  const filteredLevelPresets =
    selectedLevel === 'all'
      ? MUSIC_LEVEL_PRESETS
      : MUSIC_LEVEL_PRESETS.filter((preset) => preset.level === selectedLevel)

  const activeLevelMeta =
    selectedLevel === 'all'
      ? null
      : MUSIC_LEVELS.find((lvl) => lvl.level === selectedLevel) ?? null

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-4 overflow-y-auto px-3 py-2 sm:px-5">
      {/* Subsección principal: Música por niveles */}
      <section aria-label="Música por niveles" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
          <div>
            <h2 className="text-lg font-black tracking-tight text-white sm:text-xl">
              Música por niveles
            </h2>
            <p className="text-xs text-zinc-400">
              {activeLevelMeta
                ? `${activeLevelMeta.title} — ${activeLevelMeta.subtitle}`
                : 'Elige tu nivel y carga secuencia, tempo, compás y rasgueo de un toque'}
            </p>
          </div>

          {/* Filtros táctiles por nivel (Todos / Nivel 1 / Nivel 2 / Nivel 3) */}
          <div
            role="group"
            aria-label="Filtrar música por nivel"
            className="flex items-center gap-1 rounded-full border border-white/12 bg-zinc-900/80 p-1 backdrop-blur-xl"
          >
            <button
              type="button"
              onClick={() => setSelectedLevel('all')}
              aria-pressed={selectedLevel === 'all'}
              className={`flex min-h-[36px] items-center justify-center rounded-full px-3.5 text-xs font-extrabold transition-all active:scale-95 ${
                selectedLevel === 'all'
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'text-zinc-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Todos
            </button>

            {MUSIC_LEVELS.map((lvl) => {
              const isSelected = selectedLevel === lvl.level
              return (
                <button
                  key={lvl.level}
                  type="button"
                  onClick={() => setSelectedLevel(lvl.level)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>{lvl.shortLabel}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Grid compacto de tarjetas por nivel para tablet landscape */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredLevelPresets.map((preset) => {
            const levelMeta =
              MUSIC_LEVELS.find((l) => l.level === preset.level) ??
              MUSIC_LEVELS[0]
            const strumInfo = STRUMMING_PATTERNS.find(
              (p) => p.id === preset.strummingPatternId,
            )
            const coverage = getChordCoverage(
              preset.chords,
              chordMastery,
              todayChords,
            )
            const isLoaded = activeProgressionId === preset.id

            return (
              <article
                key={preset.id}
                className={`relative flex flex-col justify-between overflow-hidden rounded-[26px] border bg-zinc-900/70 p-4 shadow-lg backdrop-blur-2xl transition-all ${
                  isLoaded
                    ? 'border-emerald-400/75 shadow-[0_0_28px_rgba(52,211,153,0.16)]'
                    : 'border-white/12 hover:border-white/25'
                }`}
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b ${levelMeta.accentGradient}`}
                />

                <div className="relative z-10 space-y-2.5">
                  {/* Cabecera: Badge de nivel + indicador de acordes cubiertos según Progreso */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${levelMeta.badgeClass}`}
                    >
                      {levelMeta.title}
                    </span>

                    <span
                      title={
                        coverage.allCovered
                          ? 'Todos los acordes de este preset ya están cubiertos en tu Progreso'
                          : `${coverage.coveredCount} de ${coverage.uniqueChords.length} acordes cubiertos en Progreso`
                      }
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        coverage.allCovered
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/12 bg-black/45 text-zinc-300'
                      }`}
                    >
                      {coverage.allCovered ? (
                        <>
                          <span aria-hidden="true">✓</span>
                          <span>Cubierto</span>
                        </>
                      ) : (
                        <span>
                          {coverage.coveredCount}/{coverage.uniqueChords.length}{' '}
                          cubiertos
                        </span>
                      )}
                    </span>
                  </div>

                  {/* Nombre del preset */}
                  <h3 className="text-base font-extrabold tracking-tight text-white">
                    {preset.name}
                  </h3>

                  {/* Secuencia de acordes con marca visual en los acordes ya cubiertos */}
                  <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-white/10 bg-black/40 px-2.5 py-2">
                    {preset.chords.map((chordId, idx) => {
                      const isChordCovered = coverage.coveredSet.has(chordId)
                      return (
                        <div
                          key={`${preset.id}-${chordId}-${idx}`}
                          className="flex items-center gap-1"
                        >
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-black ${
                              isChordCovered
                                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                                : 'border-white/10 bg-white/8 text-zinc-200'
                            }`}
                          >
                            <span>{chordId}</span>
                            {isChordCovered && (
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          {idx < preset.chords.length - 1 && (
                            <span
                              className="text-[10px] text-zinc-600"
                              aria-hidden="true"
                            >
                              →
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {/* Metadatos: BPM base, patrón de rasgueo y duración por compás */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold text-zinc-300">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {preset.baseBpm} BPM
                    </span>
                    <span className="rounded-md border border-white/10 bg-black/35 px-2 py-0.5 text-zinc-200">
                      {strumInfo?.shortLabel ?? 'Básico'}
                    </span>
                    <span className="text-zinc-400">
                      {preset.measureDurationLabel}
                    </span>
                  </div>
                </div>

                {/* Botón táctil Cargar en Estudio */}
                <button
                  type="button"
                  onClick={() => onLoadLevelPreset(preset)}
                  className={`relative z-10 mt-3 flex min-h-[42px] w-full items-center justify-center rounded-2xl text-xs font-extrabold transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-sm ${
                    isLoaded
                      ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-white text-zinc-950 hover:bg-zinc-200'
                  }`}
                >
                  {isLoaded ? 'Cargado · Ir al Estudio' : 'Cargar en Estudio'}
                </button>
              </article>
            )
          })}
        </div>
      </section>

      {/* Subsección complementaria: Progresiones rápidas */}
      <section aria-label="Progresiones destacadas" className="space-y-2.5 pb-1">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="text-sm font-extrabold tracking-wide text-zinc-300 uppercase">
            Progresiones Destacadas
          </h3>
          <span className="text-xs text-zinc-500">
            {PROGRESSION_LIBRARY.length} circuitos rápidos
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {PROGRESSION_LIBRARY.map((preset) => {
            const isLoaded = preset.id === activeProgressionId
            const strumInfo = STRUMMING_PATTERNS.find(
              (p) => p.id === preset.strummingPatternId,
            )
            const coverage = getChordCoverage(
              preset.chords,
              chordMastery,
              todayChords,
            )

            return (
              <article
                key={preset.id}
                className={`relative flex flex-col justify-between overflow-hidden rounded-[24px] border bg-zinc-900/60 p-4 shadow-md backdrop-blur-xl transition-all ${
                  isLoaded
                    ? 'border-emerald-400/70'
                    : 'border-white/10 hover:border-white/22'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-zinc-400">
                      {preset.genre}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        coverage.allCovered
                          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                          : 'border-white/10 bg-black/40 text-zinc-400'
                      }`}
                    >
                      {coverage.allCovered
                        ? '✓ Cubierto'
                        : `${coverage.coveredCount}/${coverage.uniqueChords.length} cubiertos`}
                    </span>
                  </div>

                  <h4 className="text-sm font-extrabold text-white">
                    {preset.title}
                  </h4>

                  <div className="flex flex-wrap items-center gap-1 text-xs font-bold text-zinc-200">
                    {preset.chords.map((chordId, idx) => (
                      <span
                        key={`${preset.id}-${chordId}-${idx}`}
                        className="inline-flex items-center gap-1"
                      >
                        <span className="rounded-md bg-white/8 px-1.5 py-0.5">
                          {chordId}
                        </span>
                        {idx < preset.chords.length - 1 && (
                          <span className="text-zinc-600">→</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-zinc-400">
                    {preset.bpm} BPM · {strumInfo?.shortLabel ?? 'Pop 4/4'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onLoadProgression(preset)}
                    className={`flex min-h-[36px] items-center justify-center rounded-xl px-3 text-xs font-extrabold transition-all active:scale-95 ${
                      isLoaded
                        ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'bg-white/12 text-white hover:bg-white hover:text-zinc-950'
                    }`}
                  >
                    Cargar en Estudio
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default LibraryView
