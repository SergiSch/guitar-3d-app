import {
  playAcousticStrum,
  playMetronomeClick,
  startReferenceTone,
  stopReferenceTone,
  unlockAudioContext,
} from '../audio/acousticEngine'
import type { ChordDefinition } from '../types/guitar'

export {
  playMetronomeClick,
  startReferenceTone,
  stopReferenceTone,
  unlockAudioContext,
}

/**
 * Mantiene compatibilidad con componentes existentes (p. ej. ABDrillView)
 * delegando al motor acústico mejorado de src/audio/acousticEngine.ts.
 */
export function playChordStrum(chord: ChordDefinition): void {
  playAcousticStrum(chord, {
    direction: 'down',
    velocity: 0.9,
    staggerMs: 18,
  })
}
