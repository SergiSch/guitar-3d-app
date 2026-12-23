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

// Proporciones estilizadas por dedo (1 = índice cerca de la cejilla ... 4 = meñique hacia el cuerpo)
const FINGER_ANATOMY: Readonly<Record<FingerNumber, FingerAnatomy>> = {
  1: {
    knuckleOffsetX: -0.44,
    knuckleOffsetY: -0.82,
    knuckleOffsetZ: 0.34,
    restOffsetX: -0.42,
    restY: -0.46,
    restZ: 0.62,
    radius: 0.056,
    archBonus: 0.04,
  },
  2: {
    knuckleOffsetX: -0.15,
    knuckleOffsetY: -0.8,
    knuckleOffsetZ: 0.36,
    restOffsetX: -0.14,
    restY: -0.44,
    restZ: 0.64,
    radius: 0.058,
    archBonus: 0.08,
  },
  3: {
    knuckleOffsetX: 0.15,
    knuckleOffsetY: -0.82,
    knuckleOffsetZ: 0.35,
    restOffsetX: 0.16,
    restY: -0.47,
    restZ: 0.62,
    radius: 0.054,
    archBonus: 0.06,
  },
  4: {
    knuckleOffsetX: 0.42,
    knuckleOffsetY: -0.87,
    knuckleOffsetZ: 0.31,
    restOffsetX: 0.44,
    restY: -0.54,
    restZ: 0.58,
    radius: 0.047,
    archBonus: 0.02,
  },
}

// Altura ergonómica del pulgar en la parte trasera del mástil según el acorde
// Más arriba en acordes abiertos cómodos; más centrado en acordes con mayor apertura (G, D)
const THUMB_POSTURE_BY_CHORD: Readonly<
  Record<ChordId, { fretBias: number; y: number }>
> = {
  Em: { fretBias: 1.85, y: 0.2 },
  Am: { fretBias: 1.65, y: 0.18 },
  E: { fretBias: 1.65, y: 0.2 },
  C: { fretBias: 1.95, y: 0.14 },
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

  // Referencias de malla para actualizar transformaciones en useFrame sin re-renders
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

  // Estado cinemático mutable (sin asignaciones en useFrame)
  const palmXRef = useRef<number>(initialPalmX)
  const targetPalmXRef = useRef<number>(initialPalmX)

  const rigsRef = useRef<Record<FingerNumber, FingerRigRefs>>({
    1: createInitialFingerRig(1, chord, initialPalmX),
    2: createInitialFingerRig(2, chord, initialPalmX),
    3: createInitialFingerRig(3, chord, initialPalmX),
    4: createInitialFingerRig(4, chord, initialPalmX),
  })

  const thumbStateRef = useRef({
    base: new THREE.Vector3(),
    mid: new THREE.Vector3(),
    tipCurrent: new THREE.Vector3(
      getFretCenterX(2, 0.45),
      THUMB_POSTURE_BY_CHORD[chord.id].y,
      -FRETBOARD_THICKNESS - getNeckDepthAtX(getFretCenterX(2, 0.45)) - 0.055,
    ),
    tipTarget: new THREE.Vector3(
      getFretCenterX(2, 0.45),
      THUMB_POSTURE_BY_CHORD[chord.id].y,
      -FRETBOARD_THICKNESS - getNeckDepthAtX(getFretCenterX(2, 0.45)) - 0.055,
    ),
    segPos: new THREE.Vector3(),
    segQuat: new THREE.Quaternion(),
  })

  // Actualizar objetivos al cambiar de acorde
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
        rig.p3Target.set(tx, ty, tz + 0.01)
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
    const thumbZ = -FRETBOARD_THICKNESS - getNeckDepthAtX(thumbX) - 0.055
    thumbStateRef.current.tipTarget.set(thumbX, thumbSpec.y, thumbZ)
  }, [chord])

  // Materiales compartidos estilizados de alto contraste sobre el diapasón oscuro
  const materials = useMemo(() => {
    const handSkin = new THREE.MeshStandardMaterial({
      color: '#d8c8b8',
      roughness: 0.62,
      metalness: 0.04,
      transparent: true,
      opacity: 0.88,
    })

    const palmMat = new THREE.MeshStandardMaterial({
      color: '#c6b4a3',
      roughness: 0.68,
      metalness: 0.04,
      transparent: true,
      opacity: 0.78,
    })

    const knuckleMat = new THREE.MeshStandardMaterial({
      color: '#e2d4c5',
      roughness: 0.55,
      metalness: 0.05,
      transparent: true,
      opacity: 0.9,
    })

    const thumbPadRingMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.12,
    })

    const fingerTipMats: Record<FingerNumber, THREE.MeshStandardMaterial> = {
      1: new THREE.MeshStandardMaterial({
        color: FINGER_PALETTE[1].hex,
        emissive: FINGER_PALETTE[1].hex,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.1,
      }),
      2: new THREE.MeshStandardMaterial({
        color: FINGER_PALETTE[2].hex,
        emissive: FINGER_PALETTE[2].hex,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.1,
      }),
      3: new THREE.MeshStandardMaterial({
        color: FINGER_PALETTE[3].hex,
        emissive: FINGER_PALETTE[3].hex,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.1,
      }),
      4: new THREE.MeshStandardMaterial({
        color: FINGER_PALETTE[4].hex,
        emissive: FINGER_PALETTE[4].hex,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.1,
      }),
    }

    return { handSkin, palmMat, knuckleMat, thumbPadRingMat, fingerTipMats }
  }, [])

  useEffect(() => {
    return () => {
      materials.handSkin.dispose()
      materials.palmMat.dispose()
      materials.knuckleMat.dispose()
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

    // Interpolar palma
    palmXRef.current = THREE.MathUtils.lerp(
      palmXRef.current,
      targetPalmXRef.current,
      lerpAlpha,
    )
    const palmX = palmXRef.current

    if (palmGroupRef.current) {
      palmGroupRef.current.position.set(palmX, -1.16, 0.1)
    }

    // Medir desplazamiento máximo activo para centrar sutilmente el pulgar durante transiciones
    let maxActiveTravel = 0

    // Resolver e interpolar los 4 dedos (1-4)
    for (const finger of FINGER_NUMBERS) {
      const rig = rigsRef.current[finger]
      const anatomy = FINGER_ANATOMY[finger]
      const meshes = fingerMeshesRef.current[finger]

      rig.p3Current.lerp(rig.p3Target, lerpAlpha)

      // Arco de elevación suave sobre las cuerdas mientras el dedo cambia de traste/cuerda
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
          liftZ = Math.sin(progress * Math.PI) * Math.min(0.28, rig.travelStartDist * 0.2)
        } else {
          rig.travelStartDist = 0
        }
      }

      // P0: nudillo base sobre el borde superior de la palma
      rig.p0.set(
        palmX + anatomy.knuckleOffsetX,
        anatomy.knuckleOffsetY,
        anatomy.knuckleOffsetZ,
      )

      // P3 efectivo (incluyendo arco de elevación durante viaje)
      const tipX = rig.p3Current.x
      const tipY = rig.p3Current.y
      const tipZ = rig.p3Current.z + liftZ

      // Altura del arco de las falanges: mayor cuando el dedo alcanza cuerdas graves (+Y)
      const reachFactor = Math.max(0, tipY + 0.55)
      const archHeight = rig.isActive
        ? 0.42 + reachFactor * 0.34 + anatomy.archBonus
        : 0.16 + anatomy.archBonus

      // P1 (articulación proximal PIP) y P2 (articulación distal DIP) formando arco clásico
      rig.p1.set(
        THREE.MathUtils.lerp(rig.p0.x, tipX, 0.42),
        THREE.MathUtils.lerp(rig.p0.y, tipY, 0.42),
        Math.max(rig.p0.z, tipZ) + archHeight,
      )
      rig.p2.set(
        THREE.MathUtils.lerp(rig.p0.x, tipX, 0.8),
        THREE.MathUtils.lerp(rig.p0.y, tipY, 0.8),
        tipZ + archHeight * 0.56,
      )

      // Actualizar nodos de falanges y articulaciones
      if (meshes.j0) meshes.j0.position.copy(rig.p0)
      if (meshes.j1) meshes.j1.position.copy(rig.p1)
      if (meshes.j2) meshes.j2.position.copy(rig.p2)

      if (meshes.tipGroup) {
        meshes.tipGroup.position.set(tipX, tipY, tipZ)
      }
      if (meshes.badgeMesh) {
        meshes.badgeMesh.visible = rig.isActive
      }

      // Temporal tip vector reutilizando p3Target? No — usar p3Current temporalmente con +liftZ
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

    // Resolver pulgar en la parte posterior del mástil (-Z)
    const thumb = thumbStateRef.current
    const transitionCenterBlend = Math.min(1, maxActiveTravel * 1.4)
    const targetThumbY = THREE.MathUtils.lerp(
      thumb.tipTarget.y,
      0.04,
      transitionCenterBlend * 0.55,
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
    thumb.tipCurrent.z = THREE.MathUtils.lerp(
      thumb.tipCurrent.z,
      thumb.tipTarget.z,
      lerpAlpha,
    )

    // Base del pulgar en el costado izquierdo (-X) de la palma y articulación rodeando el mástil
    thumb.base.set(palmX - 0.44, -0.98, -0.06)
    thumb.mid.set(
      THREE.MathUtils.lerp(thumb.base.x, thumb.tipCurrent.x, 0.5) - 0.08,
      THREE.MathUtils.lerp(thumb.base.y, thumb.tipCurrent.y, 0.45),
      thumb.tipCurrent.z - 0.12,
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
      {/* Palma y muñeca estilizadas semitransparentes debajo del borde agudo del mástil */}
      <group ref={palmGroupRef} position={[initialPalmX, -1.16, 0.1]}>
        {/* Bloque principal de la palma */}
        <mesh
          rotation={[0.35, 0, 0]}
          scale={[1.18, 0.62, 0.48]}
          material={materials.palmMat}
        >
          <sphereGeometry args={[0.48, 20, 16]} />
        </mesh>

        {/* Puente metacarpiano hacia los nudillos */}
        <mesh
          position={[0, 0.28, 0.18]}
          rotation={[0.42, 0, Math.PI / 2]}
          material={materials.palmMat}
        >
          <capsuleGeometry args={[0.11, 0.82, 8, 16]} />
        </mesh>

        {/* Indicador sutil de muñeca */}
        <mesh
          position={[-0.08, -0.44, -0.14]}
          rotation={[0.25, 0, 0.12]}
          material={materials.palmMat}
        >
          <capsuleGeometry args={[0.16, 0.36, 8, 16]} />
        </mesh>
      </group>

      {/* 4 dedos articulados (1 = verde, 2 = azul, 3 = morado, 4 = naranja) */}
      {FINGER_NUMBERS.map((finger) => {
        const anatomy = FINGER_ANATOMY[finger]
        const tipMat = materials.fingerTipMats[finger]
        const badgeTexture = fingerTextures[finger]
        const r1 = anatomy.radius
        const r2 = anatomy.radius * 0.9
        const r3 = anatomy.radius * 0.82

        return (
          <group key={`left-finger-${finger}`}>
            {/* Articulaciones (nudillos) */}
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].j0 = el
              }}
              material={materials.knuckleMat}
            >
              <sphereGeometry args={[r1 * 1.12, 14, 14]} />
            </mesh>
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].j1 = el
              }}
              material={materials.knuckleMat}
            >
              <sphereGeometry args={[r2 * 1.08, 14, 14]} />
            </mesh>
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].j2 = el
              }}
              material={materials.knuckleMat}
            >
              <sphereGeometry args={[r3 * 1.06, 14, 14]} />
            </mesh>

            {/* 3 falanges (escaladas dinámicamente en Y a la longitud del segmento) */}
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].seg1 = el
              }}
              material={materials.handSkin}
            >
              <cylinderGeometry args={[r2, r1, 1, 14]} />
            </mesh>
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].seg2 = el
              }}
              material={materials.handSkin}
            >
              <cylinderGeometry args={[r3, r2, 1, 14]} />
            </mesh>
            <mesh
              ref={(el) => {
                fingerMeshesRef.current[finger].seg3 = el
              }}
              material={materials.handSkin}
            >
              <cylinderGeometry args={[r3 * 0.88, r3, 1, 14]} />
            </mesh>

            {/* Yema de contacto con anillo de color fijo + número legible */}
            <group
              ref={(el) => {
                fingerMeshesRef.current[finger].tipGroup = el
              }}
            >
              <mesh material={tipMat}>
                <sphereGeometry args={[r3 * 1.14, 16, 16]} />
              </mesh>
              <mesh position={[0, 0, -0.01]} material={tipMat}>
                <torusGeometry args={[r3 * 1.38, 0.015, 10, 24]} />
              </mesh>
              {badgeTexture && (
                <mesh
                  ref={(el) => {
                    fingerMeshesRef.current[finger].badgeMesh = el
                  }}
                  position={[0, 0, r3 * 1.28]}
                >
                  <circleGeometry args={[0.066, 24]} />
                  <meshBasicMaterial map={badgeTexture} transparent />
                </mesh>
              )}
            </group>
          </group>
        )
      })}

      {/* Pulgar articulado apoyado en la parte trasera del mástil (-Z) */}
      <group name="left-thumb-3d">
        <mesh
          ref={(el) => {
            thumbRefs.current.jBase = el
          }}
          material={materials.knuckleMat}
        >
          <sphereGeometry args={[0.088, 14, 14]} />
        </mesh>
        <mesh
          ref={(el) => {
            thumbRefs.current.jMid = el
          }}
          material={materials.knuckleMat}
        >
          <sphereGeometry args={[0.076, 14, 14]} />
        </mesh>
        <mesh
          ref={(el) => {
            thumbRefs.current.seg1 = el
          }}
          material={materials.handSkin}
        >
          <cylinderGeometry args={[0.074, 0.084, 1, 14]} />
        </mesh>
        <mesh
          ref={(el) => {
            thumbRefs.current.seg2 = el
          }}
          material={materials.handSkin}
        >
          <cylinderGeometry args={[0.068, 0.074, 1, 14]} />
        </mesh>

        {/* Yema del pulgar con anillo ámbar de postura visible desde la cámara Trasera */}
        <group
          ref={(el) => {
            thumbRefs.current.padGroup = el
          }}
        >
          <mesh scale={[1.15, 1.35, 0.85]} material={materials.knuckleMat}>
            <sphereGeometry args={[0.072, 16, 16]} />
          </mesh>
          <mesh
            position={[0, 0, -0.04]}
            rotation={[0, Math.PI, 0]}
            material={materials.thumbPadRingMat}
          >
            <torusGeometry args={[0.092, 0.015, 10, 24]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export default LeftHand3D
