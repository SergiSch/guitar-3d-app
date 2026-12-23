export type StrumAction = 'down' | 'up' | 'rest'

export type StrummingPatternId = 'basic' | 'ballad' | 'pop-4-4'

export interface StrumStep {
  beatLabel: string
  action: StrumAction
  accent?: boolean
  /**
   * Dinámica relativa (0.2–1.0): fuerte en tiempo 1, medio en tiempo 3, suave en contratiempos/subidas.
   */
  velocity: number
  /**
   * Si es true, ejecuta primero el "bajo tónica" (cuerda más grave del acorde) típico del estilo Balada.
   */
  bassPluck?: boolean
}

export interface StrummingPatternDefinition {
  id: StrummingPatternId
  name: string
  shortLabel: string
  notation: string
  description: string
  steps: readonly StrumStep[]
}

/**
 * 3 patrones esenciales de rasgueo en compás 4/4 (8 subdivisiones de corchea: 1 & 2 & 3 & 4 &),
 * con acentos dinámicos realistas y bajo tónica en el estilo Balada.
 */
export const STRUMMING_PATTERNS: readonly StrummingPatternDefinition[] = [
  {
    id: 'basic',
    name: 'Básico (Todo abajo)',
    shortLabel: 'Básico',
    notation: '↓ · ↓ · ↓ · ↓ ·',
    description: 'Rasgueos hacia abajo con acento fuerte en el 1 y medio en el 3.',
    steps: [
      { beatLabel: '1', action: 'down', accent: true, velocity: 1.0 },
      { beatLabel: '&', action: 'rest', velocity: 0 },
      { beatLabel: '2', action: 'down', velocity: 0.68 },
      { beatLabel: '&', action: 'rest', velocity: 0 },
      { beatLabel: '3', action: 'down', velocity: 0.82 },
      { beatLabel: '&', action: 'rest', velocity: 0 },
      { beatLabel: '4', action: 'down', velocity: 0.64 },
      { beatLabel: '&', action: 'rest', velocity: 0 },
    ],
  },
  {
    id: 'ballad',
    name: 'Balada (↓ ↓ ↑ ↑ ↓ ↑)',
    shortLabel: 'Balada',
    notation: '↓ · ↓ ↑ ↑ · ↓ ↑',
    description: 'Bajo tónica en el tiempo 1 seguido de rasgueo acústico abierto.',
    steps: [
      {
        beatLabel: '1',
        action: 'down',
        accent: true,
        velocity: 1.0,
        bassPluck: true,
      },
      { beatLabel: '&', action: 'rest', velocity: 0 },
      { beatLabel: '2', action: 'down', velocity: 0.86 },
      { beatLabel: '&', action: 'up', velocity: 0.56 },
      { beatLabel: '3', action: 'up', velocity: 0.74 },
      { beatLabel: '&', action: 'rest', velocity: 0 },
      { beatLabel: '4', action: 'down', velocity: 0.76 },
      { beatLabel: '&', action: 'up', velocity: 0.52 },
    ],
  },
  {
    id: 'pop-4-4',
    name: 'Pop 4/4 (↓ . ↓ ↑ . ↑ ↓ ↑)',
    shortLabel: 'Pop 4/4',
    notation: '↓ · ↓ ↑ · ↑ ↓ ↑',
    description: 'Rasgueo pop/folk con acento en el 1 y contratiempos ligeros.',
    steps: [
      { beatLabel: '1', action: 'down', accent: true, velocity: 1.0 },
      { beatLabel: '&', action: 'rest', velocity: 0 },
      { beatLabel: '2', action: 'down', velocity: 0.76 },
      { beatLabel: '&', action: 'up', velocity: 0.55 },
      { beatLabel: '3', action: 'rest', velocity: 0 },
      { beatLabel: '&', action: 'up', velocity: 0.68 },
      { beatLabel: '4', action: 'down', velocity: 0.78 },
      { beatLabel: '&', action: 'up', velocity: 0.52 },
    ],
  },
] as const

export function getStrummingPatternById(
  id: StrummingPatternId,
): StrummingPatternDefinition {
  return STRUMMING_PATTERNS.find((p) => p.id === id) ?? STRUMMING_PATTERNS[0]
}
