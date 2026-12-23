import * as THREE from 'three'
import type { FingerPlacement, StringNumber } from '../types/guitar'

// Dimensiones compartidas del mástil 3D (X = largo, Y = ancho, +Z = frente del diapasón)
export const FRET_COUNT = 12
export const SCALE_LENGTH = 14.0
export const NUT_X = -3.5
export const FRETBOARD_END_X = 3.95
export const HEADSTOCK_LENGTH = 1.25
export const NUT_HALF_WIDTH = 0.58
export const END_HALF_WIDTH = 0.74
export const EDGE_MARGIN = 0.11
export const FRETBOARD_THICKNESS = 0.14
export const STRING_Z_AT_NUT = 0.058
export const STRING_Z_AT_END = 0.072

export function getFretX(fret: number): number {
  if (fret <= 0) return NUT_X
  return NUT_X + SCALE_LENGTH * (1 - Math.pow(2, -fret / 12))
}

export function getFretCenterX(fret: number, bias = 0.5): number {
  const prevX = getFretX(fret - 1)
  const currX = getFretX(fret)
  return prevX + (currX - prevX) * bias
}

export function getHalfWidthAtX(x: number): number {
  const t = THREE.MathUtils.clamp(
    (x - NUT_X) / (FRETBOARD_END_X - NUT_X),
    0,
    1,
  )
  return NUT_HALF_WIDTH + t * (END_HALF_WIDTH - NUT_HALF_WIDTH)
}

export function getNeckDepthAtX(x: number): number {
  const t = THREE.MathUtils.clamp(
    (x - NUT_X) / (FRETBOARD_END_X - NUT_X),
    0,
    1,
  )
  return 0.38 + t * 0.12
}

export function getStringYAtX(stringNumber: StringNumber, x: number): number {
  // Cuerda 6 (Mi grave) arriba (+Y), cuerda 1 (Mi agudo) abajo (-Y)
  const idx = 6 - stringNumber
  const normalized = 1 - (2 * idx) / 5
  const spanHalf = getHalfWidthAtX(x) - EDGE_MARGIN
  return normalized * spanHalf
}

export function getStringZAtX(x: number): number {
  const t = THREE.MathUtils.clamp(
    (x - NUT_X) / (FRETBOARD_END_X - NUT_X),
    0,
    1,
  )
  return STRING_Z_AT_NUT + t * (STRING_Z_AT_END - STRING_Z_AT_NUT)
}

export function getPlacementCoordinates(
  placement: FingerPlacement,
): [number, number, number] {
  const x = getFretCenterX(placement.fret, 0.55)
  const y = getStringYAtX(placement.string, x)
  const z = getStringZAtX(x) + 0.045
  return [x, y, z]
}

export function computeSegmentTransform(
  start: THREE.Vector3,
  end: THREE.Vector3,
  outPosition: THREE.Vector3,
  outQuaternion: THREE.Quaternion,
): number {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const dz = end.z - start.z
  const length = Math.hypot(dx, dy, dz)

  outPosition.set(
    (start.x + end.x) * 0.5,
    (start.y + end.y) * 0.5,
    (start.z + end.z) * 0.5,
  )

  if (length > 0.0001) {
    _upAxis.set(0, 1, 0)
    _dirVec.set(dx / length, dy / length, dz / length)
    outQuaternion.setFromUnitVectors(_upAxis, _dirVec)
  } else {
    outQuaternion.identity()
  }

  return length
}

const _upAxis = new THREE.Vector3(0, 1, 0)
const _dirVec = new THREE.Vector3()
