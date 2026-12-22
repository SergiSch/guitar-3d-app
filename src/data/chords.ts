import type {
  CameraPreset,
  ChordDefinition,
  ChordId,
  FingerColorSpec,
  FingerNumber,
  PlaybackSpeed,
  StringNumber,
} from '../types/guitar'

/**
 * Paleta fija de dedos (alto contraste sobre fondo oscuro):
 * 1 = verde, 2 = azul, 3 = morado, 4 = naranja.
 */
export const FINGER_PALETTE: Readonly<Record<FingerNumber, FingerColorSpec>> = {
  1: {
    finger: 1,
    label: 'Índice',
    colorName: 'Verde',
    hex: '#22c55e',
    bgClass: 'bg-green-500',
    borderClass: 'border-green-400',
    textClass: 'text-green-300',
    badgeClass: 'bg-green-500/20 text-green-300 border-green-500/60',
  },
  2: {
    finger: 2,
    label: 'Medio',
    colorName: 'Azul',
    hex: '#3b82f6',
    bgClass: 'bg-blue-500',
    borderClass: 'border-blue-400',
    textClass: 'text-blue-300',
    badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/60',
  },
  3: {
    finger: 3,
    label: 'Anular',
    colorName: 'Morado',
    hex: '#a855f7',
    bgClass: 'bg-purple-500',
    borderClass: 'border-purple-400',
    textClass: 'text-purple-300',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/60',
  },
  4: {
    finger: 4,
    label: 'Meñique',
    colorName: 'Naranja',
    hex: '#f97316',
    bgClass: 'bg-orange-500',
    borderClass: 'border-orange-400',
    textClass: 'text-orange-300',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/60',
  },
} as const

export const FINGER_NUMBERS: readonly FingerNumber[] = [1, 2, 3, 4] as const

export const STRING_TUNING: Readonly<Record<StringNumber, string>> = {
  6: 'E2',
  5: 'A2',
  4: 'D3',
  3: 'G3',
  2: 'B3',
  1: 'E4',
} as const

/**
 * Repertorio inicial de acordes abiertos para guitarra acústica.
 */
export const CHORDS: Readonly<Record<ChordId, ChordDefinition>> = {
  Em: {
    id: 'Em',
    name: 'Mi menor',
    mutedStrings: [],
    openStrings: [6, 3, 2, 1],
    fingers: [
      { finger: 2, string: 5, fret: 2 },
      { finger: 3, string: 4, fret: 2 },
    ],
  },
  Am: {
    id: 'Am',
    name: 'La menor',
    mutedStrings: [6],
    openStrings: [5, 1],
    fingers: [
      { finger: 1, string: 2, fret: 1 },
      { finger: 2, string: 4, fret: 2 },
      { finger: 3, string: 3, fret: 2 },
    ],
  },
  E: {
    id: 'E',
    name: 'Mi mayor',
    mutedStrings: [],
    openStrings: [6, 2, 1],
    fingers: [
      { finger: 1, string: 3, fret: 1 },
      { finger: 2, string: 5, fret: 2 },
      { finger: 3, string: 4, fret: 2 },
    ],
  },
  D: {
    id: 'D',
    name: 'Re mayor',
    mutedStrings: [6, 5],
    openStrings: [4],
    fingers: [
      { finger: 1, string: 3, fret: 2 },
      { finger: 2, string: 1, fret: 2 },
      { finger: 3, string: 2, fret: 3 },
    ],
  },
  G: {
    id: 'G',
    name: 'Sol mayor',
    mutedStrings: [],
    openStrings: [4, 3],
    fingers: [
      { finger: 1, string: 5, fret: 2 },
      { finger: 2, string: 6, fret: 3 },
      { finger: 3, string: 2, fret: 3 },
      { finger: 4, string: 1, fret: 3 },
    ],
  },
  C: {
    id: 'C',
    name: 'Do mayor',
    mutedStrings: [6],
    openStrings: [3, 1],
    fingers: [
      { finger: 1, string: 2, fret: 1 },
      { finger: 2, string: 4, fret: 2 },
      { finger: 3, string: 5, fret: 3 },
    ],
  },
} as const

export const CHORD_LIST: readonly ChordDefinition[] = [
  CHORDS.Em,
  CHORDS.Am,
  CHORDS.E,
  CHORDS.D,
  CHORDS.G,
  CHORDS.C,
] as const

export const PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [0.5, 0.75, 1] as const

export const CAMERA_PRESETS: readonly CameraPreset[] = [
  {
    id: 'front',
    label: 'Frontal',
    shortLabel: 'Frontal',
    description: 'De frente al diapasón, ideal para leer la digitación',
  },
  {
    id: 'first-person',
    label: 'Primera persona',
    shortLabel: '1ª persona',
    description: 'Mirando el mástil desde arriba, como el guitarrista',
  },
  {
    id: 'back',
    label: 'Trasera',
    shortLabel: 'Trasera',
    description: 'Desde atrás del mástil para revisar la postura del pulgar',
  },
] as const
