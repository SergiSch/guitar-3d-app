/**
 * Número de dedo de la mano izquierda (1 = Índice, 2 = Medio, 3 = Anular, 4 = Meñique).
 */
export type FingerNumber = 1 | 2 | 3 | 4

/**
 * Número de cuerda de guitarra acústica en afinación estándar EADGBE:
 * 1 = Mi agudo (E4, la más delgada) ... 6 = Mi grave (E2, la más gruesa).
 */
export type StringNumber = 1 | 2 | 3 | 4 | 5 | 6

/**
 * Identificadores de acordes disponibles en el repertorio inicial.
 */
export type ChordId = 'Em' | 'Am' | 'E' | 'D' | 'G' | 'C'

/**
 * Posición exacta de un dedo sobre el diapasón.
 */
export interface FingerPlacement {
  finger: FingerNumber
  string: StringNumber
  fret: number
}

/**
 * Definición completa de un acorde para visualización 2D/3D y reproducción.
 */
export interface ChordDefinition {
  id: ChordId
  name: string
  mutedStrings: StringNumber[]
  openStrings: StringNumber[]
  fingers: FingerPlacement[]
}

/**
 * Metadatos visuales y semánticos de cada dedo en la paleta fija.
 */
export interface FingerColorSpec {
  finger: FingerNumber
  label: string
  colorName: string
  hex: string
  bgClass: string
  borderClass: string
  textClass: string
  badgeClass: string
}

/**
 * Velocidades de reproducción soportadas para animaciones y rasgueo.
 */
export type PlaybackSpeed = 0.5 | 0.75 | 1

/**
 * Presets de cámara disponibles para el visor 3D del mástil.
 */
export type CameraPresetId = 'front' | 'first-person' | 'back'

export interface CameraPreset {
  id: CameraPresetId
  label: string
  shortLabel: string
  description: string
}
