import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import {
  STRUMMING_PATTERNS,
  type StrumAction,
  type StrummingPatternId,
} from '../data/strumming'
import type { PlaybackSpeed } from '../types/guitar'

export interface RightHandGuide3DProps {
  patternId: StrummingPatternId
  currentSubdivision: number
  isPlaying: boolean
  speed: PlaybackSpeed
}

// Zona de rasgueo en el extremo derecho del mástil (hacia la boca de la guitarra)
const STRUM_ZONE_X = 3.35
const STRUM_TOP_Y = 0.86
const STRUM_BOTTOM_Y = -0.86
const STRUM_ACTIVE_Z = 0.2
const STRUM_LIFT_Z = 0.36

function createGuitarPickGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  // Púa acústica clásica apuntando hacia la izquierda (-X) para rozar las cuerdas
  shape.moveTo(-0.22, 0)
  shape.quadraticCurveTo(-0.08, 0.16, 0.14, 0.13)
  shape.quadraticCurveTo(0.22, 0, 0.14, -0.13)
  shape.quadraticCurveTo(-0.08, -0.16, -0.22, 0)
  shape.closePath()

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  })
  geometry.translate(0, 0, -0.011)
  geometry.computeVertexNormals()
  return geometry
}

export function RightHandGuide3D({
  patternId,
  currentSubdivision,
  isPlaying,
  speed,
}: RightHandGuide3DProps) {
  const carrierGroupRef = useRef<THREE.Group>(null)
  const pickMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const arrowGroupRef = useRef<THREE.Group>(null)
  const arrowMatRef = useRef<THREE.MeshBasicMaterial>(null)

  const pickGeometry = useMemo(() => createGuitarPickGeometry(), [])

  const activePattern = useMemo(
    () =>
      STRUMMING_PATTERNS.find((p) => p.id === patternId) ??
      STRUMMING_PATTERNS[0],
    [patternId],
  )

  const currentStep =
    currentSubdivision >= 0 && currentSubdivision < activePattern.steps.length
      ? activePattern.steps[currentSubdivision]
      : null

  const animRef = useRef<{
    y: number
    z: number
    targetY: number
    targetZ: number
    action: StrumAction
  }>({
    y: STRUM_TOP_Y,
    z: STRUM_LIFT_Z,
    targetY: STRUM_TOP_Y,
    targetZ: STRUM_LIFT_Z,
    action: 'rest',
  })

  useEffect(() => {
    const anim = animRef.current
    if (!isPlaying || !currentStep) {
      anim.action = 'rest'
      anim.targetY = STRUM_TOP_Y * 0.9
      anim.targetZ = STRUM_LIFT_Z
      return
    }

    anim.action = currentStep.action

    if (currentStep.action === 'down') {
      // Comienza arriba (6ª cuerda) y barre hacia abajo (1ª cuerda)
      anim.y = STRUM_TOP_Y
      anim.targetY = STRUM_BOTTOM_Y
      anim.targetZ = STRUM_ACTIVE_Z
    } else if (currentStep.action === 'up') {
      // Comienza abajo (1ª cuerda) y barre hacia arriba (6ª cuerda)
      anim.y = STRUM_BOTTOM_Y
      anim.targetY = STRUM_TOP_Y
      anim.targetZ = STRUM_ACTIVE_Z
    } else {
      // Movimiento silencioso de retorno ("péndulo al aire") separado de las cuerdas
      anim.targetY =
        currentSubdivision % 2 === 1 ? STRUM_TOP_Y * 0.85 : STRUM_BOTTOM_Y * 0.85
      anim.targetZ = STRUM_LIFT_Z
    }
  }, [isPlaying, currentStep, currentSubdivision])

  useEffect(() => {
    return () => {
      pickGeometry.dispose()
    }
  }, [pickGeometry])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const anim = animRef.current
    const sweepLambda = 8.5 + speed * 5.0
    const alpha = 1 - Math.exp(-sweepLambda * dt)

    anim.y = THREE.MathUtils.lerp(anim.y, anim.targetY, alpha)
    anim.z = THREE.MathUtils.lerp(anim.z, anim.targetZ, alpha)

    const idleBob = !isPlaying
      ? Math.sin(state.clock.elapsedTime * 2.4) * 0.05
      : 0

    if (carrierGroupRef.current) {
      carrierGroupRef.current.position.set(
        STRUM_ZONE_X,
        anim.y + idleBob,
        anim.z,
      )
      // Leve inclinación ergonómica según dirección de rasgueo
      const targetRotZ =
        anim.action === 'down' ? -0.22 : anim.action === 'up' ? 0.22 : 0
      carrierGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        carrierGroupRef.current.rotation.z,
        targetRotZ,
        alpha,
      )
    }

    const isDown = isPlaying && anim.action === 'down'
    const isUp = isPlaying && anim.action === 'up'

    if (pickMatRef.current) {
      if (isDown) {
        pickMatRef.current.color.set('#34d399')
        pickMatRef.current.emissive.set('#10b981')
        pickMatRef.current.emissiveIntensity = 0.6
        pickMatRef.current.opacity = 0.96
      } else if (isUp) {
        pickMatRef.current.color.set('#38bdf8')
        pickMatRef.current.emissive.set('#0284c7')
        pickMatRef.current.emissiveIntensity = 0.6
        pickMatRef.current.opacity = 0.96
      } else {
        pickMatRef.current.color.set('#a1a1aa')
        pickMatRef.current.emissive.set('#52525b')
        pickMatRef.current.emissiveIntensity = 0.15
        pickMatRef.current.opacity = 0.65
      }
    }

    if (arrowGroupRef.current && arrowMatRef.current) {
      arrowGroupRef.current.visible = isDown || isUp
      arrowGroupRef.current.rotation.z = isDown ? Math.PI : 0
      arrowMatRef.current.color.set(isDown ? '#34d399' : '#38bdf8')
    }
  })

  return (
    <group name="right-hand-guide-3d">
      {/* Carril vertical sutil indicando la zona de rasgueo sobre las 6 cuerdas */}
      <mesh position={[STRUM_ZONE_X, 0, 0.12]}>
        <planeGeometry args={[0.045, STRUM_TOP_Y - STRUM_BOTTOM_Y]} />
        <meshBasicMaterial
          color="#52525b"
          transparent
          opacity={0.38}
          depthWrite={false}
        />
      </mesh>

      {/* Púa estilizada + sujeción compacta + flecha direccional (↓ / ↑) */}
      <group
        ref={carrierGroupRef}
        position={[STRUM_ZONE_X, STRUM_TOP_Y * 0.9, STRUM_LIFT_Z]}
      >
        {/* Púa acústica */}
        <mesh geometry={pickGeometry}>
          <meshStandardMaterial
            ref={pickMatRef}
            color="#a1a1aa"
            emissive="#52525b"
            emissiveIntensity={0.2}
            roughness={0.32}
            metalness={0.15}
            transparent
            opacity={0.85}
          />
        </mesh>

        {/* Sugerencia compacta de pinza (pulgar e índice sosteniendo la púa) */}
        <mesh position={[0.14, 0.03, 0.06]} rotation={[0, 0, -0.35]}>
          <capsuleGeometry args={[0.055, 0.16, 8, 12]} />
          <meshStandardMaterial
            color="#d8c8b8"
            roughness={0.65}
            transparent
            opacity={0.72}
          />
        </mesh>
        <mesh position={[0.16, -0.05, -0.03]} rotation={[0, 0, 0.4]}>
          <capsuleGeometry args={[0.048, 0.14, 8, 12]} />
          <meshStandardMaterial
            color="#c6b4a3"
            roughness={0.68}
            transparent
            opacity={0.68}
          />
        </mesh>

        {/* Flecha direccional de rasgueo (apunta ↓ o ↑) */}
        <group ref={arrowGroupRef} position={[0.36, 0, 0.04]} visible={false}>
          <mesh position={[0, -0.05, 0]}>
            <planeGeometry args={[0.04, 0.16]} />
            <meshBasicMaterial
              ref={arrowMatRef}
              color="#34d399"
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0.07, 0]}>
            <coneGeometry args={[0.075, 0.12, 3]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export default RightHandGuide3D
