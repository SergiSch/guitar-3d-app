import type { StrummingPatternId } from './strumming'
import type { ChordId, PlaybackSpeed } from '../types/guitar'

export type ProgressionDifficulty = 'Principiante' | 'Intermedio'

export interface ProgressionPreset {
  id: string
  title: string
  subtitle: string
  genre: string
  difficulty: ProgressionDifficulty
  chords: readonly ChordId[]
  speed: PlaybackSpeed
  bpm: number
  strummingPatternId: StrummingPatternId
  accentGradient: string
}

/**
 * Biblioteca de progresiones listas para cargar de un toque en el Estudio 3D.
 */
export const PROGRESSION_LIBRARY: readonly ProgressionPreset[] = [
  {
    id: 'complete-journey',
    title: 'Ruta Acústica Completa',
    subtitle: 'Recorre los 6 acordes esenciales en un solo circuito',
    genre: 'Práctica integral',
    difficulty: 'Principiante',
    chords: ['Em', 'Am', 'D', 'G', 'C', 'E'],
    speed: 0.75,
    bpm: 60,
    strummingPatternId: 'pop-4-4',
    accentGradient: 'from-emerald-500/20 via-teal-500/10 to-transparent',
  },
  {
    id: 'pop-immortal',
    title: 'Pop Clásico (I–V–vi–IV)',
    subtitle: 'La progresión más usada en canciones pop y folk',
    genre: 'Pop acústico',
    difficulty: 'Principiante',
    chords: ['G', 'D', 'Em', 'C'],
    speed: 1,
    bpm: 80,
    strummingPatternId: 'pop-4-4',
    accentGradient: 'from-sky-500/20 via-blue-500/10 to-transparent',
  },
  {
    id: 'campfire-ballad',
    title: 'Balada de Fogata',
    subtitle: 'Cambios fluidos con cadencia cálida en tono menor',
    genre: 'Balada',
    difficulty: 'Principiante',
    chords: ['Em', 'C', 'G', 'D'],
    speed: 0.75,
    bpm: 60,
    strummingPatternId: 'ballad',
    accentGradient: 'from-purple-500/20 via-fuchsia-500/10 to-transparent',
  },
  {
    id: 'pivot-starter',
    title: 'Dedos Pivote (Inicio Rápido)',
    subtitle: 'Aprovecha dedos compartidos entre Em, Am y E',
    genre: 'Técnica base',
    difficulty: 'Principiante',
    chords: ['Em', 'Am', 'E', 'Em'],
    speed: 0.5,
    bpm: 40,
    strummingPatternId: 'basic',
    accentGradient: 'from-amber-500/20 via-orange-500/10 to-transparent',
  },
  {
    id: 'folk-melodic',
    title: 'Folk Melódico en La Menor',
    subtitle: 'Transición natural desde Am hacia C, G y D',
    genre: 'Indie / Folk',
    difficulty: 'Intermedio',
    chords: ['Am', 'C', 'G', 'D'],
    speed: 0.75,
    bpm: 60,
    strummingPatternId: 'ballad',
    accentGradient: 'from-rose-500/20 via-pink-500/10 to-transparent',
  },
  {
    id: 'bright-major',
    title: 'Cadencia Mayor Brillante',
    subtitle: 'Entrena la agilidad entre G (4 dedos), C y D',
    genre: 'Acústico alegre',
    difficulty: 'Intermedio',
    chords: ['G', 'C', 'D', 'G'],
    speed: 1,
    bpm: 80,
    strummingPatternId: 'basic',
    accentGradient: 'from-lime-500/20 via-emerald-500/10 to-transparent',
  },
] as const
