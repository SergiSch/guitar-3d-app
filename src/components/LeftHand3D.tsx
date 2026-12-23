import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FINGER_NUMBERS, FINGER_PALETTE } from '../data/chords'
import type {
  ChordDefinition,
  ChordId,
  FingerNumber,
  PlaybackSpeed,
} from '../types/guitar'
import {
  computeSegmentTransform,
  FRETBOARD_THICKNESS,
  getFretCenterX,
  getNeckDepthAtX,
  getPlacementCoordinates,
} from '../utils/neckGeometry'

export interface LeftHand3DProps {
  chord: ChordDefinition
  speed: PlaybackSpeed
  fingerTextures: Readonly<Record<FingerNumber, THREE.CanvasTexture | null>>
}

interface FingerAnatomy {
  knuckleOffsetX: number
  knuckleOffsetY: number
  knuckleOffsetZ: number
  restOffsetX: number
  restY: number
  restZ: number
  radius: number
  archBonus: number
}

// Proporciones orgánicas y estilizadas por dedo (más esbeltas para no tapar cuerdas vecinas)
const FINGER_ANATOMY: Readonly<Record<FingerNumber, FingerAnatomy>> = {
  1: {
    knuckleOffsetX: -0.42,
    knuckleOffsetY: -0.88,
    knuckleOffsetZ: 0.3,
    restOffsetX: -0.4,
    restY: -0.52,
    restZ: 0.56,
    radius: 0.046,
    archBonus: 0.05,
  },
  2: {
    knuckleOffsetX: -0.14,
    knuckleOffsetY: -0.86,
    knuckleOffsetZ: 0.32,
    restOffsetX: -0.14,
    restY: -0.5,
    restZ: 0.58,
    radius: 0.048,
    archBonus: 0.09,
  },
  3: {
    knuckleOffsetX: 0.14,
    knuckleOffsetY: -0.88,
    knuckleOffsetZ: 0.31,
    restOffsetX: 0.15,
    restY: -0.53,
    restZ: 0.56,
    radius: 0.045,
    archBonus: 0.07,
  },
  4: {
    knuckleOffsetX: 0.39,
    knuckleOffsetY: -0.92,
    knuckleOffsetZ: 0.27,
    restOffsetX: 0.41,
    restY: -0.58,
    restZ: 0.52,
    radius: 0.04,
    archBonus: 0.03,
  },
}

// Postura ergonómica del pulgar sobre la parte trasera del mástil según el acorde
const THUMB_POSTURE_BY_CHORD: Readonly<
  Record<ChordId, { fretBias: number; y: number }>
> = {
  Em: { fretBias: 1.85, y: 0.18 },
  Am: { fretBias: 1.65, y: 0.16 },
  E: { fretBias: 1.65, y: 0.18 },
  C: { fretBias: 1.95, y: 0.12 },
  D: { fretBias: 2.25, y: 0.02 },
  G: { fretBias: 2.35, y: -0.02 },
}

function getTargetPalmX(chord: ChordDefinition): number {
  if (chord.fingers.length === 0) return getFretCenterX(2, 0.5)
  let sumX = 0
  for (const placement of chord.fingers) {
    sumX += getFretCenterX(placement.fret, 0.55)
  }
  const avgX = sumX / chord.fingers.length
  return THREE.MathUtils.clamp(
    avgX,
    getFretCenterX(1, 0.7),
    getFretCenterX(3, 0.4),
  )
}

interface FingerRigRefs {
  p0: THREE.Vector3
  p1: THREE.Vector3
  p2: THREE.Vector3
  p3Current: THREE.Vector3
  p3Target: THREE.Vector3
  travelStartDist: number
  isActive: boolean
  segPos: THREE.Vector3
  segQuat: THREE.Quaternion
}

function createInitialFingerRig(
  finger: FingerNumber,
  chord: ChordDefinition,
  palmX: number,
): FingerRigRefs {
  const anatomy = FINGER_ANATOMY[finger]
  const placement = chord.fingers.find((f) => f.finger === finger)
  const tip = placement
    ? new THREE.Vector3(...getPlacementCoordinates(placement))
    : new THREE.Vector3(
        palmX + anatomy.restOffsetX,
        anatomy.restY,
        anatomy.restZ,
      )

  return {
    p0: new THREE.Vector3(
      palmX + anatomy.knuckleOffsetX,
      anatomy.knuckleOffsetY,
      anatomy.knuckleOffsetZ,
    ),
    p1: new THREE.Vector3(),
    p2: new THREE.Vector3(),
    p3Current: tip.clone(),
    p3Target: tip.clone(),
    travelStartDist: 0,
    isActive: Boolean(placement),
    segPos: new THREE.Vector3(),
    segQuat: new THREE.Quaternion(),
  }
}

export function LeftHand3D({ chord, speed, fingerTextures }: LeftHand3DProps) {
  const initialPalmX = useMemo(() => getTargetPalmX(chord), []) // eslint-disable-line react-hooks/exhaustive-deps

  const palmGroupRef = useRef<THREE.Group>(null)

  const fingerMeshesRef = useRef<
    Record<
      FingerNumber,
      {
        seg1: THREE.Mesh | null
        seg2: THREE.Mesh | null
        seg3: THREE.Mesh | null
        j0: THREE.Mesh | null
        j1: THREE.Mesh | null
        j2: THREE.Mesh | null
        tipGroup: THREE.Group | null
        badgeMesh: THREE.Mesh | null
      }
    >
  >({
    1: {
      seg1: null,
      seg2: null,
      seg3: null,
      j0: null,
      j1: null,
      j2: null,
      tipGroup: null,
      badgeMesh: null,
    },
    2: {
      seg1: null,
      seg2: null,
      seg3: null,
      j0: null,
      j1: null,
      j2: null,
      tipGroup: null,
      badgeMesh: null,
    },
    3: {
      seg1: null,
      seg2: null,
      seg3: null,
      j0: null,
      j1: null,
      j2: null,
      tipGroup: null,
      badgeMesh: null,
    },
    4: {
      seg1: null,
      seg2: null,
      seg3: null,
      j0: null,
      j1: null,
      j2: null,
      tipGroup: null,
      badgeMesh: null,
    },
  })

  const thumbRefs = useRef<{
    seg1: THREE.Mesh | null
    seg2: THREE.Mesh | null
    jBase: THREE.Mesh | null
    jMid: THREE.Mesh | null
    padGroup: THREE.Group | null
  }>({
    seg1: null,
    seg2: null,
    jBase: null,
    jMid: null,
    padGroup: null,
  })

  const palmXRef = useRef<number>(initialPalmX)
  const targetPalmXRef = useRef<number>(initialPalmX)

  const rigsRef = useRef<Record<FingerNumber, FingerRigRefs>>({
    1: createInitialFingerRig(1, chord, initialPalmX),
    2: createInitialFingerRig(2, chord, initialPalmX),
    3: createInitialFingerRig(3, chord, initialPalmX),
    4: createInitialFingerRig(4, chord, initialPalmX),
  })

  const initialThumbX = getFretCenterX(2, 0.45)
  const initialThumbZ =
    -FRETBOARD_THICKNESS - getNeckDepthAtX(initialThumbX) - 0.032

  const thumbStateRef = useRef({
    base: new THREE.Vector3(),
    mid: new THREE.Vector3(),
    tipCurrent: new THREE.Vector3(
      initialThumbX,
      THUMB_POSTURE_BY_CHORD[chord.id].y,
      initialThumbZ,
    ),
    tipTarget: new THREE.Vector3(
      initialThumbX,
      THUMB_POSTURE_BY_CHORD[chord.id].y,
      initialThumbZ,
    ),
    segPos: new THREE.Vector3(),
    segQuat: new THREE.Quaternion(),
  })

  useEffect(() => {
    const nextPalmX = getTargetPalmX(chord)
    targetPalmXRef.current = nextPalmX

    for (const finger of FINGER_NUMBERS) {
      const rig = rigsRef.current[finger]
      const anatomy = FINGER_ANATOMY[finger]
      const placement = chord.fingers.find((f) => f.finger === finger)

      if (placement) {
        const [tx, ty, tz] = getPlacementCoordinates(placement)
        rig.isActive = true
        rig.p3Target.set(tx, ty, tz + 0.008)
        rig.travelStartDist = Math.hypot(
          tx - rig.p3Current.x,
          ty - rig.p3Current.y,
        )
      } else {
        rig.isActive = false
        rig.p3Target.set(
          nextPalmX + anatomy.restOffsetX,
          anatomy.restY,
          anatomy.restZ,
        )
        rig.travelStartDist = 0
      }
    }

    const thumbSpec = THUMB_POSTURE_BY_CHORD[chord.id]
    const baseFret = Math.floor(thumbSpec.fretBias)
    const frac = thumbSpec.fretBias - baseFret
    const thumbX = getFretCenterX(Math.max(1, baseFret), 0.35 + frac * 0.45)
    const thumbZ = -FRETBOARD_THICKNESS - getNeckDepthAtX(thumbX) - 0.032
    thumbStateRef.current.tipTarget.set(thumbX, thumbSpec.y, thumbZ)
  }, [chord])

  // Materiales cálidos mate y translúcidos con menor contraste en palma/muñeca para no tapar el diapasón
  const materials = useMemo(() => {
    const phalanxMat = new THREE.MeshStandardMaterial({
      color: '#cbb9a8',
      roughness: 0.74,
      metalness: 0.02,
      transparent: true,
      opacity: 0.76,
    })

    const jointMat = new THREE.MeshStandardMaterial({
      color: '#d2c2b2',
      roughness: 0.72,
      metalness: 0.02,
      transparent: true,
      opacity: 0.78,
    })

    // Palma y muñeca muy sutiles (translúcidas) para sugerir postura sin restar protagonismo al diapasón
    const palmMat = new THREE.MeshStandardMaterial({
      color: '#8f8176',
      roughness: 0.88,
      metalness: 0.01,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })

    const thumbSkinMat = new THREE.MeshStandardMaterial({
      color: '#c8b6a4',
      roughness: 0.72,
      metalness: 0.02,
      transparent: true,
      opacity: 0.84,
    })

    const thumbPadRingMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.42,
      roughness: 0.38,
      metalness: 0.1,
      transparent: true,
      opacity: 0.9,
    })

    const fingerTipMats: Record<FingerNumber, THREE.MeshStandardMaterial> = {
      1: new THREE.MeshStandardMaterial({
        color: FINGER_PALETTE[1].hex,
        emissive: FINGER_PALETTE[1].hex,
        emissiveIntensity: 0.32,
        roughness: 0.35,
        metalness: 0.08,
      }),
      2: new THREE.MeshStandardMaterial({
        color: FINGER_PALETTE[2].hex,
        emissive: FINGER_PALETTE[2].hex,
        emissiveIntensity: 0.32,
        roughness: 0.35,
        metalness: 0.08,
      }),
      3: new THREE.MeshStandardMaterial({
        color: FINGER_PALETTE[3].hex,
        emissive: FINGER_PALETTE[3].hex,
        emissiveIntensity: 0.32,
        roughness: 0.35,
        metalness: 0.08,
      }),
      4: new THREE.MeshStandardMaterial({
        color: FINGER_PALETTE[4].hex,
        emissive: FINGER_PALETTE[4].hex,
        emissiveIntensity: 0.32,
        roughness: 0.35,
        metalness: 0.08,
      }),
    }

    return {
      phalanxMat,
      jointMat,
      palmMat,
      thumbSkinMat,
      thumbPadRingMat,
      fingerTipMats,
    }
  }, [])

  useEffect(() => {
    return () => {
      materials.phalanxMat.dispose()
      materials.jointMat.dispose()
      materials.palmMat.dispose()
      materials.thumbSkinMat.dispose()
      materials.thumbPadRingMat.dispose()
      materials.fingerTipMats[1].dispose()
      materials.fingerTipMats[2].dispose()
      materials.fingerTipMats[3].dispose()
      materials.fingerTipMats[4].dispose()
    }
  }, [materials])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const lerpAlpha = 1 - Math.exp(-(6.8 + speed * 3.8) * dt)

    palmXRef.current = THREE.MathUtils.lerp(
      palmXRef.current,
      targetPalmXRef.current,
      lerpAlpha,
    )
    const palmX = palmXRef.current

    if (palmGroupRef.current) {
      palmGroupRef.current.position.set(palmX, -1.24, 0.04)
    }

    let maxActiveTravel = 0

    for (const finger of FINGER_NUMBERS) {
      const rig = rigsRef.current[finger]
      const anatomy = FINGER_ANATOMY[finger]
      const meshes = fingerMeshesRef.current[finger]

      rig.p3Current.lerp(rig.p3Target, lerpAlpha)

      let liftZ = 0
      if (rig.isActive && rig.travelStartDist > 0.08) {
        const remXY = Math.hypot(
          rig.p3Target.x - rig.p3Current.x,
          rig.p3Target.y - rig.p3Current.y,
        )
        if (remXY > 0.01) {
          maxActiveTravel = Math.max(maxActiveTravel, remXY)
          const progress = THREE.MathUtils.clamp(
            1 - remXY / rig.travelStartDist,
            0,
            1,
          )
          liftZ =
            Math.sin(progress * Math.PI) *
            Math.min(0.26, rig.travelStartDist * 0.18)
        } else {
          rig.travelStartDist = 0
        }
      }

      rig.p0.set(
        palmX + anatomy.knuckleOffsetX,
        anatomy.knuckleOffsetY,
        anatomy.knuckleOffsetZ,
      )

      const tipX = rig.p3Current.x
      const tipY = rig.p3Current.y
      const tipZ = rig.p3Current.z + liftZ

      const reachFactor = Math.max(0, tipY + 0.55)
      const archHeight = rig.isActive
        ? 0.38 + reachFactor * 0.32 + anatomy.archBonus
        : 0.14 + anatomy.archBonus

      rig.p1.set(
        THREE.MathUtils.lerp(rig.p0.x, tipX, 0.44),
        THREE.MathUtils.lerp(rig.p0.y, tipY, 0.44),
        Math.max(rig.p0.z, tipZ) + archHeight,
      )
      rig.p2.set(
        THREE.MathUtils.lerp(rig.p0.x, tipX, 0.8),
        THREE.MathUtils.lerp(rig.p0.y, tipY, 0.8),
        tipZ + archHeight * 0.54,
      )

      if (meshes.j0) meshes.j0.position.copy(rig.p0)
      if (meshes.j1) meshes.j1.position.copy(rig.p1)
      if (meshes.j2) meshes.j2.position.copy(rig.p2)

      if (meshes.tipGroup) {
        meshes.tipGroup.position.set(tipX, tipY, tipZ)
      }
      if (meshes.badgeMesh) {
        meshes.badgeMesh.visible = rig.isActive
      }

      const prevZ = rig.p3Current.z
      rig.p3Current.z = tipZ

      if (meshes.seg1) {
        const len1 = computeSegmentTransform(
          rig.p0,
          rig.p1,
          rig.segPos,
          rig.segQuat,
        )
        meshes.seg1.position.copy(rig.segPos)
        meshes.seg1.quaternion.copy(rig.segQuat)
        meshes.seg1.scale.set(1, Math.max(len1, 0.01), 1)
      }

      if (meshes.seg2) {
        const len2 = computeSegmentTransform(
          rig.p1,
          rig.p2,
          rig.segPos,
          rig.segQuat,
        )
        meshes.seg2.position.copy(rig.segPos)
        meshes.seg2.quaternion.copy(rig.segQuat)
        meshes.seg2.scale.set(1, Math.max(len2, 0.01), 1)
      }

      if (meshes.seg3) {
        const len3 = computeSegmentTransform(
          rig.p2,
          rig.p3Current,
          rig.segPos,
          rig.segQuat,
        )
        meshes.seg3.position.copy(rig.segPos)
        meshes.seg3.quaternion.copy(rig.segQuat)
        meshes.seg3.scale.set(1, Math.max(len3, 0.01), 1)
      }

      rig.p3Current.z = prevZ
    }

    // Anclaje limpio y ergonómico del pulgar abrazando el perfil trasero del mástil
    const thumb = thumbStateRef.current
    const transitionCenterBlend = Math.min(1, maxActiveTravel * 1.35)
    const targetThumbY = THREE.MathUtils.lerp(
      thumb.tipTarget.y,
      0.03,
      transitionCenterBlend * 0.5,
    )

    thumb.tipCurrent.x = THREE.MathUtils.lerp(
      thumb.tipCurrent.x,
      thumb.tipTarget.x,
      lerpAlpha,
    )
    thumb.tipCurrent.y = THREE.MathUtils.lerp(
      thumb.tipCurrent.y,
      targetThumbY,
      lerpAlpha,
    )
    // Mantener la yema pegada al contorno curvo real del mástil trasero
    const surfaceZ =
      -FRETBOARD_THICKNESS - getNeckDepthAtX(thumb.tipCurrent.x) - 0.032
    thumb.tipCurrent.z = THREE.MathUtils.lerp(
      thumb.tipCurrent.z,
      surfaceZ,
      lerpAlpha,
    )

    // Base anclada limpiamente a la eminencia tenar de la palma
    thumb.base.set(palmX - 0.36, -0.98, -0.14)
    const midX = THREE.MathUtils.lerp(thumb.base.x, thumb.tipCurrent.x, 0.56)
    const midNeckDepth = getNeckDepthAtX(midX)
    thumb.mid.set(
      midX - 0.04,
      THREE.MathUtils.lerp(thumb.base.y, thumb.tipCurrent.y, 0.52),
      -FRETBOARD_THICKNESS - midNeckDepth * 0.88 - 0.05,
    )

    const tMeshes = thumbRefs.current
    if (tMeshes.jBase) tMeshes.jBase.position.copy(thumb.base)
    if (tMeshes.jMid) tMeshes.jMid.position.copy(thumb.mid)
    if (tMeshes.padGroup) tMeshes.padGroup.position.copy(thumb.tipCurrent)

    if (tMeshes.seg1) {
      const len1 = computeSegmentTransform(
        thumb.base,
        thumb.mid,
        thumb.segPos,
        thumb.segQuat,
      )
      tMeshes.seg1.position.copy(thumb.segPos)
      tMeshes.seg1.quaternion.copy(thumb.segQuat)
      tMeshes.seg1.scale.set(1, Math.max(len1, 0.01), 1)
    }

    if (tMeshes.seg2) {
      const len2 = computeSegmentTransform(
        thumb.mid,
        thumb.tipCurrent,
        thumb.segPos,
        thumb.segQuat,
      )
      tMeshes.seg2.position.copy(thumb.segPos)
      tMeshes.seg2.quaternion.copy(thumb.segQuat)
      tMeshes.seg2.scale.set(1, Math.max(len2, 0.01), 1)
    }
  })

  return (
    <group name="left-hand-3d">
      {/* Palma y muñeca translúcidas de bajo contraste para no tapar el diapasón */}
      <group ref={palmGroupRef} position={[initialPalmX, -1.24, 0.04]}>
        <mesh
          rotation={[0.32, 0, 0]}
          scale={[1.08, 0.54, 0.4]}
          material={materials.palmMat}
        >
          <sphereGeometry args={[0.45, 24, 18]} />
        </mesh>

        <mesh
          position={[0, 0.28, 0.2]}
          rotation={[0.4, 0, Math.PI / 2]}
          material={materials.palmMat}
        >
          <capsuleGeometry args={[0.088, 0.76, 10, 18]} />
        </mesh>

        <mesh
          position={[-0.06, -0.4, -0.14]}
          rotation={[0.22, 0, 0.1]}
          material={materials.palmMat}
        >
          <capsuleGeometry args={[0.135, 0.3, 10, 18]} />
        </mesh>
      </group>

      {/* 4 dedos orgánicos con falanges suavizadas y yemas en la paleta fija */}
      {FINGER_NUMBERS.map((finger) => {
        const anatomy = FINGER_ANATOMY[finger]
        const tipMat = materials.fingerTipMats[finger]
        const badgeTexture = fingerTextures[finger]
        const r1 = anatomy.radius
        const r2 = anatomy.radius * 0.9
        const r3 = anatomy.radius * 0.8

        return (
          <group key={`left-finger-${finger}`}>
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].j0 = el
              }}
              material={materials.jointMat}
            >
              <sphereGeometry args={[r1 * 1.03, 18, 16]} />
            </mesh>
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].j1 = el
              }}
              material={materials.jointMat}
            >
              <sphereGeometry args={[r2 * 1.02, 18, 16]} />
            </mesh>
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].j2 = el
              }}
              material={materials.jointMat}
            >
              <sphereGeometry args={[r3 * 1.02, 18, 16]} />
            </mesh>

            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].seg1 = el
              }}
              material={materials.phalanxMat}
            >
              <cylinderGeometry args={[r2, r1, 1, 20]} />
            </mesh>
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].seg2 = el
              }}
              material={materials.phalanxMat}
            >
              <cylinderGeometry args={[r3, r2, 1, 20]} />
            </mesh>
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].seg3 = el
              }}
              material={materials.phalanxMat}
            >
              <cylinderGeometry args={[r3 * 0.9, r3, 1, 20]} />
            </mesh>

            <group
              ref={(el) => {
                fingerMeshesRef.current[finger].tipGroup = el
              }}
            >
              <mesh material={tipMat}>
                <sphereGeometry args={[r3 * 1.18, 20, 18]} />
              </mesh>
              <mesh position={[0, 0, -0.008]} material={tipMat}>
                <torusGeometry args={[r3 * 1.44, 0.013, 12, 26]} />
              </mesh>
              {badgeTexture && (
                <mesh
                  ref={(el) => {
                    fingerMeshesRef.current[finger].badgeMesh = el
                  }}
                  position={[0, 0, r3 * 1.32]}
                >
                  <circleGeometry args={[0.064, 24]} />
                  <meshBasicMaterial map={badgeTexture} transparent />
                </mesh>
              )}
            </group>
          </group>
        )
      })}

      {/* Pulgar con anclaje limpio y apoyo ergonómico sobre el perfil trasero */}
      <group name="left-thumb-3d">
        <mesh
          ref={(el) => {
            thumbRefs.current.jBase = el
          }}
          material={materials.palmMat}
        >
          <sphereGeometry args={[0.078, 18, 16]} />
        </mesh>
        <mesh
          ref={(el) => {
            thumbRefs.current.jMid = el
          }}
          material={materials.thumbSkinMat}
        >
          <sphereGeometry args={[0.064, 18, 16]} />
        </mesh>
        <mesh
          ref={(el) => {
            thumbRefs.current.seg1 = el
          }}
          material={materials.thumbSkinMat}
        >
          <cylinderGeometry args={[0.062, 0.072, 1, 20]} />
        </mesh>
        <mesh
          ref={(el) => {
            thumbRefs.current.seg2 = el
          }}
          material={materials.thumbSkinMat}
        >
          <cylinderGeometry args={[0.058, 0.062, 1, 20]} />
        </mesh>

        {/* Yema ergonómica plana apoyada en el lomo del mástil (vista Trasera) */}
        <group
          ref={(el) => {
            thumbRefs.current.padGroup = el
          }}
        >
          <mesh scale={[1.15, 1.42, 0.65]} material={materials.thumbSkinMat}>
            <sphereGeometry args={[0.066, 20, 18]} />
          </mesh>
          <mesh
            position={[0, 0, -0.032]}
            rotation={[0, Math.PI, 0]}
            material={materials.thumbPadRingMat}
          >
            <torusGeometry args={[0.088, 0.013, 12, 28]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export default LeftHand3D
