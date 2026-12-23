export type StrumAction = 'down' | 'up' | 'rest'

export type StrummingPatternId = 'basic' | 'ballad' | 'pop-4-4'

export interface StrumStep {
  beatLabel: string
  action: StrumAction
  accent?: boolean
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
 * 3 patrones esenciales de rasgueo en compás 4/4 (8 subdivisiones de corchea: 1 & 2 & 3 & 4 &).
 */
export const STRUMMING_PATTERNS: readonly StrummingPatternDefinition[] = [
  {
    id: 'basic',
    name: 'Básico (Todo abajo)',
    shortLabel: 'Básico',
    notation: '↓ · ↓ · ↓ · ↓ ·',
    description: 'Un rasgueo hacia abajo en cada pulso del compás (1, 2, 3, 4).',
    steps: [
      { beatLabel: '1', action: 'down', accent: true },
      { beatLabel: '&', action: 'rest' },
      { beatLabel: '2', action: 'down' },
      { beatLabel: '&', action: 'rest' },
      { beatLabel: '3', action: 'down' },
      { beatLabel: '&', action: 'rest' },
      { beatLabel: '4', action: 'down' },
      { beatLabel: '&', action: 'rest' },
    ],
  },
  {
    id: 'ballad',
    name: 'Balada (↓ ↓ ↑ ↑ ↓ ↑)',
    shortLabel: 'Balada',
    notation: '↓ · ↓ ↑ ↑ · ↓ ↑',
    description: 'Patrón fluido ideal para baladas acústicas y cambios suaves.',
    steps: [
      { beatLabel: '1', action: 'down', accent: true },
      { beatLabel: '&', action: 'rest' },
      { beatLabel: '2', action: 'down' },
      { beatLabel: '&', action: 'up' },
      { beatLabel: '3', action: 'up' },
      { beatLabel: '&', action: 'rest' },
      { beatLabel: '4', action: 'down' },
      { beatLabel: '&', action: 'up' },
    ],
  },
  {
    id: 'pop-4-4',
    name: 'Pop 4/4 (↓ . ↓ ↑ . ↑ ↓ ↑)',
    shortLabel: 'Pop 4/4',
    notation: '↓ · ↓ ↑ · ↑ ↓ ↑',
    description: 'El rasgueo pop/folk más popular en guitarra acústica.',
    steps: [
      { beatLabel: '1', action: 'down', accent: true },
      { beatLabel: '&', action: 'rest' },
      { beatLabel: '2', action: 'down' },
      { beatLabel: '&', action: 'up' },
      { beatLabel: '3', action: 'rest' },
      { beatLabel: '&', action: 'up' },
      { beatLabel: '4', action: 'down' },
      { beatLabel: '&', action: 'up' },
    ],
  },
] as const
