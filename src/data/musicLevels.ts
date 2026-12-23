import type { StrummingPatternId } from './strumming'
import type { ChordId } from '../types/guitar'

export type MusicLevelNumber = 1 | 2 | 3

export interface MusicLevelMeta {
  level: MusicLevelNumber
  title: string
  shortLabel: string
  subtitle: string
  badgeClass: string
  accentGradient: string
}

export interface MusicLevelPreset {
  id: string
  name: string
  level: MusicLevelNumber
  chords: readonly ChordId[]
  baseBpm: number
  strummingPatternId: StrummingPatternId
  beatsPerBar: 4
  barsPerChord: 1 | 2
  measureDurationLabel: string
}

export const MUSIC_LEVELS: readonly MusicLevelMeta[] = [
  {
    level: 1,
    title: 'Nivel 1: Base',
    shortLabel: 'Nivel 1',
    subtitle: 'Primeros cambios suaves con dedos pivote y rasgueo abajo',
    badgeClass: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200',
    accentGradient: 'from-emerald-500/20 via-emerald-500/5 to-transparent',
  },
  {
    level: 2,
    title: 'Nivel 2: Esenciales',
    shortLabel: 'Nivel 2',
    subtitle: 'Progresiones clásicas de balada y folk con acordes abiertos',
    badgeClass: 'border-sky-400/45 bg-sky-500/15 text-sky-200',
    accentGradient: 'from-sky-500/20 via-sky-500/5 to-transparent',
  },
  {
    level: 3,
    title: 'Nivel 3: Transiciones & Ritmo',
    shortLabel: 'Nivel 3',
    subtitle: 'Cambios más ágiles a tempo vivo y patrones completos 4/4',
    badgeClass: 'border-purple-400/45 bg-purple-500/15 text-purple-200',
    accentGradient: 'from-purple-500/20 via-purple-500/5 to-transparent',
  },
] as const

export const MUSIC_LEVEL_PRESETS: readonly MusicLevelPreset[] = [
  // Nivel 1: Base
  {
    id: 'lvl1-em-am-pulse',
    name: 'Pulso Inicial Menor',
    level: 1,
    chords: ['Em', 'Am'],
    baseBpm: 64,
    strummingPatternId: 'basic',
    beatsPerBar: 4,
    barsPerChord: 2,
    measureDurationLabel: '2 compases (4/4)',
  },
  {
    id: 'lvl1-pivot-bridge',
    name: 'Puente con Dedos Pivote',
    level: 1,
    chords: ['Em', 'E', 'Am', 'Em'],
    baseBpm: 68,
    strummingPatternId: 'basic',
    beatsPerBar: 4,
    barsPerChord: 1,
    measureDurationLabel: '1 compás (4/4)',
  },
  {
    id: 'lvl1-open-breath',
    name: 'Respiración Abierta',
    level: 1,
    chords: ['Em', 'C', 'Em', 'Am'],
    baseBpm: 70,
    strummingPatternId: 'basic',
    beatsPerBar: 4,
    barsPerChord: 2,
    measureDurationLabel: '2 compases (4/4)',
  },

  // Nivel 2: Esenciales
  {
    id: 'lvl2-campfire-ballad',
    name: 'Balada de Fogata',
    level: 2,
    chords: ['Em', 'C', 'G', 'D'],
    baseBpm: 74,
    strummingPatternId: 'ballad',
    beatsPerBar: 4,
    barsPerChord: 1,
    measureDurationLabel: '1 compás (4/4)',
  },
  {
    id: 'lvl2-folk-am',
    name: 'Cadencia Folk en Am',
    level: 2,
    chords: ['Am', 'C', 'G', 'D'],
    baseBpm: 76,
    strummingPatternId: 'ballad',
    beatsPerBar: 4,
    barsPerChord: 1,
    measureDurationLabel: '1 compás (4/4)',
  },
  {
    id: 'lvl2-major-triad',
    name: 'Tríada Mayor Acústica',
    level: 2,
    chords: ['G', 'C', 'D', 'G'],
    baseBpm: 78,
    strummingPatternId: 'pop-4-4',
    beatsPerBar: 4,
    barsPerChord: 1,
    measureDurationLabel: '1 compás (4/4)',
  },

  // Nivel 3: Transiciones & Ritmo
  {
    id: 'lvl3-pop-groove',
    name: 'Pop Acústico Vivo',
    level: 3,
    chords: ['G', 'D', 'Em', 'C'],
    baseBpm: 88,
    strummingPatternId: 'pop-4-4',
    beatsPerBar: 4,
    barsPerChord: 1,
    measureDurationLabel: '1 compás (4/4)',
  },
  {
    id: 'lvl3-full-circuit',
    name: 'Circuito Completo (6 Acordes)',
    level: 3,
    chords: ['Em', 'Am', 'D', 'G', 'C', 'E'],
    baseBpm: 84,
    strummingPatternId: 'pop-4-4',
    beatsPerBar: 4,
    barsPerChord: 1,
    measureDurationLabel: '1 compás (4/4)',
  },
  {
    id: 'lvl3-agile-switches',
    name: 'Cambios Ágiles D–G–C–E',
    level: 3,
    chords: ['D', 'G', 'C', 'E'],
    baseBpm: 92,
    strummingPatternId: 'ballad',
    beatsPerBar: 4,
    barsPerChord: 1,
    measureDurationLabel: '1 compás (4/4)',
  },
] as const

export const CHORD_COVERED_MASTERY_THRESHOLD = 60
