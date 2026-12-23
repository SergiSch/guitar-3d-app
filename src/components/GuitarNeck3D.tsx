import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { type ComponentRef, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FINGER_NUMBERS, FINGER_PALETTE } from '../data/chords'
import type {
  CameraPresetId,
  ChordDefinition,
  FingerNumber,
  FingerPlacement,
  PlaybackSpeed,
  StringNumber,
} from '../types/guitar'

export interface GuitarNeck3DProps {
  chord: ChordDefinition
  previousChord: ChordDefinition | null
  transitionKey: number
  cameraPreset: CameraPresetId
  isPlaying: boolean
  speed: PlaybackSpeed
  currentBeat: number
}

// Dimensiones del mástil en unidades de escena (eje X = largo, eje Y = ancho, eje +Z = frente del diapasón)
const FRET_COUNT = 12
const SCALE_LENGTH = 14.0
const NUT_X = -3.5
const FRETBOARD_END_X = 3.95
const HEADSTOCK_LENGTH = 1.25
const NUT_HALF_WIDTH = 0.58
const END_HALF_WIDTH = 0.74
const EDGE_MARGIN = 0.11
const FRETBOARD_THICKNESS = 0.14
const STRING_Z_AT_NUT = 0.058
const STRING_Z_AT_END = 0.072

const SINGLE_INLAY_FRETS = [3, 5, 7, 9] as const
const DOUBLE_INLAY_FRET = 12
const ALL_STRINGS: readonly StringNumber[] = [6, 5, 4, 3, 2, 1]

interface StringSpec {
  number: StringNumber
  radius: number
  color: string
  metalness: number
  roughness: number
}

// 6ª cuerda (Mi grave, bronce entorchado grueso) -> 1ª cuerda (Mi agudo, acero liso fino)
const STRING_SPECS: readonly StringSpec[] = [
  { number: 6, radius: 0.022, color: '#c88a55', metalness: 0.84, roughness: 0.32 },
  { number: 5, radius: 0.018, color: '#cfa068', metalness: 0.85, roughness: 0.3 },
  { number: 4, radius: 0.0145, color: '#d7b07c', metalness: 0.86, roughness: 0.27 },
  { number: 3, radius: 0.0115, color: '#dfc296', metalness: 0.88, roughness: 0.24 },
  { number: 2, radius: 0.0088, color: '#e2e8f0', metalness: 0.92, roughness: 0.18 },
  { number: 1, radius: 0.0068, color: '#f8fafc', metalness: 0.94, roughness: 0.16 },
] as const

interface CameraPose {
  position: [number, number, number]
  target: [number, number, number]
}

const CAMERA_POSES: Readonly<Record<CameraPresetId, CameraPose>> = {
  front: {
    position: [-0.35, 0.0, 8.6],
    target: [-0.35, 0.0, 0.0],
  },
  'first-person': {
    position: [-0.75, 5.1, 4.15],
    target: [-1.1, -0.08, 0.0],
  },
  back: {
    position: [-1.15, 0.55, -6.1],
    target: [-1.25, 0.0, -0.25],
  },
}

function getFretX(fret: number): number {
  if (fret <= 0) return NUT_X
  return NUT_X + SCALE_LENGTH * (1 - Math.pow(2, -fret / 12))
}

function getFretCenterX(fret: number, bias = 0.5): number {
  const prevX = getFretX(fret - 1)
  const currX = getFretX(fret)
  return prevX + (currX - prevX) * bias
}

function getHalfWidthAtX(x: number): number {
  const t = THREE.MathUtils.clamp(
    (x - NUT_X) / (FRETBOARD_END_X - NUT_X),
    0,
    1,
  )
  return NUT_HALF_WIDTH + t * (END_HALF_WIDTH - NUT_HALF_WIDTH)
}

function getNeckDepthAtX(x: number): number {
  const t = THREE.MathUtils.clamp(
    (x - NUT_X) / (FRETBOARD_END_X - NUT_X),
    0,
    1,
  )
  return 0.38 + t * 0.12
}

function getStringYAtX(stringNumber: StringNumber, x: number): number {
  // Cuerda 6 (Mi grave) arriba (+Y), cuerda 1 (Mi agudo) abajo (-Y)
  const idx = 6 - stringNumber
  const normalized = 1 - (2 * idx) / 5
  const spanHalf = getHalfWidthAtX(x) - EDGE_MARGIN
  return normalized * spanHalf
}

function getStringZAtX(x: number): number {
  const t = THREE.MathUtils.clamp(
    (x - NUT_X) / (FRETBOARD_END_X - NUT_X),
    0,
    1,
  )
  return STRING_Z_AT_NUT + t * (STRING_Z_AT_END - STRING_Z_AT_NUT)
}

function createWoodTexture(
  baseHex: string,
  grainHex: string,
  highlightHex: string,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * canvas.height
    const thickness = 1 + (i % 3)
    ctx.fillStyle = i % 4 === 0 ? highlightHex : grainHex
    ctx.globalAlpha = i % 4 === 0 ? 0.1 : 0.16
    ctx.fillRect(0, y, canvas.width, thickness)
  }

  ctx.globalAlpha = 1
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

function createFingerBadgeTexture(
  finger: FingerNumber,
  hexColor: string,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.clearRect(0, 0, 256, 256)

  // Círculo principal con color fijo del dedo
  ctx.beginPath()
  ctx.arc(128, 128, 118, 0, Math.PI * 2)
  ctx.fillStyle = hexColor
  ctx.fill()

  // Aro interior sutil de alto contraste
  ctx.beginPath()
  ctx.arc(128, 128, 108, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.lineWidth = 8
  ctx.stroke()

  // Número del dedo centrado con contorno oscuro para máxima legibilidad
  ctx.font = '900 136px Inter, system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(9, 9, 11, 0.82)'
  ctx.lineWidth = 18
  ctx.strokeText(String(finger), 128, 134)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(String(finger), 128, 134)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

function createThumbGuideTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 384
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.clearRect(0, 0, 256, 384)

  // Silueta ovalada ergonómica para el apoyo del pulgar
  ctx.beginPath()
  ctx.ellipse(128, 192, 92, 146, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(245, 158, 11, 0.2)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)'
  ctx.lineWidth = 10
  ctx.setLineDash([18, 12])
  ctx.stroke()
  ctx.setLineDash([])

  // Etiqueta clara
  ctx.font = '800 36px Inter, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fef3c7'
  ctx.fillText('PULGAR', 128, 178)

  ctx.font = '600 22px Inter, system-ui, sans-serif'
  ctx.fillStyle = 'rgba(253, 230, 138, 0.9)'
  ctx.fillText('Apoyo central', 128, 220)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

function createTaperedFretboardGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(NUT_X, -NUT_HALF_WIDTH)
  shape.lineTo(FRETBOARD_END_X, -END_HALF_WIDTH)
  shape.lineTo(FRETBOARD_END_X, END_HALF_WIDTH)
  shape.lineTo(NUT_X, NUT_HALF_WIDTH)
  shape.closePath()

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: FRETBOARD_THICKNESS,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  })
  geometry.translate(0, 0, -FRETBOARD_THICKNESS)
  geometry.computeVertexNormals()
  return geometry
}

function createRoundedNeckBackGeometry(): THREE.BufferGeometry {
  const xSegments = 24
  const thetaSegments = 18
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let ix = 0; ix <= xSegments; ix++) {
    const u = ix / xSegments
    const x = NUT_X + u * (FRETBOARD_END_X - NUT_X)
    const hw = getHalfWidthAtX(x)
    const depth = getNeckDepthAtX(x)

    for (let it = 0; it <= thetaSegments; it++) {
      const v = it / thetaSegments
      const theta = v * Math.PI
      const y = -hw * Math.cos(theta)
      const z = -FRETBOARD_THICKNESS - depth * Math.pow(Math.sin(theta), 0.85)
      positions.push(x, y, z)
      uvs.push(u * 2, v)
    }
  }

  const stride = thetaSegments + 1
  for (let ix = 0; ix < xSegments; ix++) {
    for (let it = 0; it < thetaSegments; it++) {
      const a = ix * stride + it
      const b = (ix + 1) * stride + it
      const c = (ix + 1) * stride + (it + 1)
      const d = ix * stride + (it + 1)
      // Orientación hacia afuera (-Z en la parte trasera del mástil)
      indices.push(a, d, b)
      indices.push(d, c, b)
    }
  }

  // Tapa izquierda (lado cejilla, normal -X)
  const leftCenterIdx = positions.length / 3
  positions.push(NUT_X, 0, -FRETBOARD_THICKNESS)
  uvs.push(0, 0.5)
  for (let it = 0; it < thetaSegments; it++) {
    indices.push(leftCenterIdx, it, it + 1)
  }

  // Tapa derecha (lado cuerpo, normal +X)
  const rightCenterIdx = positions.length / 3
  const lastRingOffset = xSegments * stride
  positions.push(FRETBOARD_END_X, 0, -FRETBOARD_THICKNESS)
  uvs.push(1, 0.5)
  for (let it = 0; it < thetaSegments; it++) {
    indices.push(rightCenterIdx, lastRingOffset + it + 1, lastRingOffset + it)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function computeCylinderTransform(
  start: THREE.Vector3,
  end: THREE.Vector3,
): {
  position: [number, number, number]
  quaternion: THREE.Quaternion
  length: number
} {
  const dir = new THREE.Vector3().subVectors(end, start)
  const length = dir.length()
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5)
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize(),
  )
  return {
    position: [mid.x, mid.y, mid.z],
    quaternion,
    length,
  }
}

function getPlacementCoordinates(
  placement: FingerPlacement,
): [number, number, number] {
  const x = getFretCenterX(placement.fret, 0.55)
  const y = getStringYAtX(placement.string, x)
  const z = getStringZAtX(x) + 0.045
  return [x, y, z]
}

interface AnimatedFingerMarkerProps {
  finger: FingerNumber
  placement: FingerPlacement | undefined
  previousPlacement: FingerPlacement | undefined
  transitionKey: number
  texture: THREE.CanvasTexture | null
  isPlaying: boolean
  speed: PlaybackSpeed
  currentBeat: number
}

function AnimatedFingerMarker({
  finger,
  placement,
  previousPlacement,
  transitionKey,
  texture,
  isPlaying,
  speed,
  currentBeat,
}: AnimatedFingerMarkerProps) {
  const groupRef = useRef<THREE.Group>(null)
  const bodyMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const haloMeshRef = useRef<THREE.Mesh>(null)
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null)

  const colorSpec = FINGER_PALETTE[finger]

  const initialPos = useMemo<[number, number, number]>(() => {
    if (placement) return getPlacementCoordinates(placement)
    return [getFretCenterX(2, 0.55), 0, 0.34]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const currentPosRef = useRef<THREE.Vector3>(new THREE.Vector3(...initialPos))
  const targetPosRef = useRef<THREE.Vector3>(new THREE.Vector3(...initialPos))
  const isActiveRef = useRef<boolean>(Boolean(placement))
  const scaleRef = useRef<number>(placement ? 1 : 0)
  const highlightRef = useRef<number>(0)
  const travelStartDistRef = useRef<number>(0)

  useEffect(() => {
    if (placement) {
      const [tx, ty, tz] = getPlacementCoordinates(placement)
      const wasActive = isActiveRef.current
      isActiveRef.current = true
      targetPosRef.current.set(tx, ty, tz)

      if (!wasActive) {
        // El dedo entra al diapasón: desciende limpiamente desde arriba del traste
        currentPosRef.current.set(tx, ty, tz + 0.28)
        travelStartDistRef.current = 0
      } else {
        // El dedo ya estaba apoyado: desliza suavemente hacia su nueva cuerda/traste
        travelStartDistRef.current = Math.hypot(
          tx - currentPosRef.current.x,
          ty - currentPosRef.current.y,
        )
      }

      if (transitionKey > 0) {
        const changedPosition =
          !previousPlacement ||
          previousPlacement.string !== placement.string ||
          previousPlacement.fret !== placement.fret
        if (changedPosition) {
          highlightRef.current = 1
        }
      }
    } else {
      isActiveRef.current = false
      highlightRef.current = 0
      travelStartDistRef.current = 0
      targetPosRef.current.set(
        currentPosRef.current.x,
        currentPosRef.current.y,
        0.34,
      )
    }
  }, [placement, previousPlacement, transitionKey])

  useFrame((state, delta) => {
    const group = groupRef.current
    if (!group) return

    const dt = Math.min(delta, 0.05)

    // Interpolación suave de posición (más pausada a 0.5x para seguir visualmente el dedo)
    const moveAlpha = 1 - Math.exp(-(6.5 + speed * 4.0) * dt)
    currentPosRef.current.lerp(targetPosRef.current, moveAlpha)

    // Pequeño arco de elevación sobre las cuerdas mientras el dedo viaja
    let liftArcZ = 0
    const startDist = travelStartDistRef.current
    if (isActiveRef.current && startDist > 0.06) {
      const remXY = Math.hypot(
        targetPosRef.current.x - currentPosRef.current.x,
        targetPosRef.current.y - currentPosRef.current.y,
      )
      if (remXY > 0.008) {
        const progress = THREE.MathUtils.clamp(1 - remXY / startDist, 0, 1)
        liftArcZ = Math.sin(progress * Math.PI) * Math.min(0.24, startDist * 0.16)
      } else {
        travelStartDistRef.current = 0
      }
    }

    group.position.set(
      currentPosRef.current.x,
      currentPosRef.current.y,
      currentPosRef.current.z + liftArcZ,
    )

    // Decaimiento suave del resalte al cambiar de posición (~0.8 s)
    if (highlightRef.current > 0) {
      highlightRef.current = Math.max(0, highlightRef.current - dt * 1.25)
    }
    const h = highlightRef.current

    const beatBoost = isPlaying && currentBeat === 1 ? 0.045 : 0
    const playingPulse = isPlaying
      ? Math.sin(state.clock.elapsedTime * 5.2 * speed + finger) * 0.025
      : 0
    const highlightPop = Math.sin(h * Math.PI) * 0.18
    const desiredScale = isActiveRef.current
      ? 1 + highlightPop + beatBoost + playingPulse
      : 0

    const scaleAlpha = 1 - Math.exp(-12 * dt)
    scaleRef.current = THREE.MathUtils.lerp(
      scaleRef.current,
      desiredScale,
      scaleAlpha,
    )
    group.scale.setScalar(scaleRef.current)
    group.visible = scaleRef.current > 0.02

    if (bodyMatRef.current) {
      bodyMatRef.current.emissiveIntensity = 0.28 + h * 0.95
    }

    if (haloMeshRef.current && haloMatRef.current) {
      const showHalo = h > 0.01 && isActiveRef.current
      haloMeshRef.current.visible = showHalo
      if (showHalo) {
        const haloScale = 1 + (1 - h) * 0.85
        haloMeshRef.current.scale.setScalar(haloScale)
        haloMatRef.current.opacity = h * 0.9
      }
    }
  })

  return (
    <group
      ref={groupRef}
      position={initialPos}
      scale={placement ? 1 : 0.001}
      visible={Boolean(placement)}
    >
      {/* Halo luminoso breve que destaca al dedo recién movido */}
      <mesh ref={haloMeshRef} position={[0, 0, -0.006]} visible={false}>
        <ringGeometry args={[0.095, 0.132, 32]} />
        <meshBasicMaterial
          ref={haloMatRef}
          color={colorSpec.hex}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Cuerpo cilíndrico plano del marcador */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.086, 0.092, 0.056, 32]} />
        <meshStandardMaterial
          ref={bodyMatRef}
          color={colorSpec.hex}
          emissive={colorSpec.hex}
          emissiveIntensity={0.28}
          roughness={0.32}
          metalness={0.12}
        />
      </mesh>

      {/* Cara superior con número de dedo de alto contraste */}
      {texture && (
        <mesh position={[0, 0, 0.03]}>
          <circleGeometry args={[0.083, 32]} />
          <meshBasicMaterial map={texture} transparent />
        </mesh>
      )}
    </group>
  )
}

interface AcousticStringMeshProps {
  spec: StringSpec
  isMuted: boolean
  isPlaying: boolean
  speed: PlaybackSpeed
}

function AcousticStringMesh({
  spec,
  isMuted,
  isPlaying,
  speed,
}: AcousticStringMeshProps) {
  const fretboardStringRef = useRef<THREE.Mesh>(null)

  const mainSegment = useMemo(() => {
    const start = new THREE.Vector3(
      NUT_X - 0.02,
      getStringYAtX(spec.number, NUT_X),
      STRING_Z_AT_NUT,
    )
    const end = new THREE.Vector3(
      FRETBOARD_END_X,
      getStringYAtX(spec.number, FRETBOARD_END_X),
      STRING_Z_AT_END,
    )
    return computeCylinderTransform(start, end)
  }, [spec.number])

  const headstockSegment = useMemo(() => {
    const yNut = getStringYAtX(spec.number, NUT_X)
    const start = new THREE.Vector3(NUT_X - 0.02, yNut, STRING_Z_AT_NUT)
    const end = new THREE.Vector3(
      NUT_X - HEADSTOCK_LENGTH + 0.14,
      yNut * 0.92,
      STRING_Z_AT_NUT - 0.2,
    )
    return computeCylinderTransform(start, end)
  }, [spec.number])

  useFrame((state) => {
    if (!fretboardStringRef.current) return
    if (isPlaying && !isMuted) {
      const freq = 26 * speed + (7 - spec.number) * 3.5
      const amp = 0.0045 + spec.radius * 0.18
      const offset = Math.sin(state.clock.elapsedTime * freq) * amp
      fretboardStringRef.current.position.y = mainSegment.position[1] + offset
    } else {
      fretboardStringRef.current.position.y = mainSegment.position[1]
    }
  })

  return (
    <group>
      {/* Tramo sobre el diapasón */}
      <mesh
        ref={fretboardStringRef}
        position={mainSegment.position}
        quaternion={mainSegment.quaternion}
      >
        <cylinderGeometry args={[spec.radius, spec.radius, mainSegment.length, 14]} />
        <meshStandardMaterial
          color={spec.color}
          metalness={spec.metalness}
          roughness={spec.roughness}
          opacity={isMuted ? 0.45 : 1}
          transparent={isMuted}
        />
      </mesh>

      {/* Tramo hacia el clavijero */}
      <mesh
        position={headstockSegment.position}
        quaternion={headstockSegment.quaternion}
      >
        <cylinderGeometry
          args={[spec.radius, spec.radius, headstockSegment.length, 10]}
        />
        <meshStandardMaterial
          color={spec.color}
          metalness={spec.metalness}
          roughness={spec.roughness}
          opacity={isMuted ? 0.45 : 0.9}
          transparent
        />
      </mesh>
    </group>
  )
}

interface CameraRigProps {
  cameraPreset: CameraPresetId
}

function CameraRig({ cameraPreset }: CameraRigProps) {
  const { camera } = useThree()
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const isTransitioningRef = useRef<boolean>(false)
  const desiredPosRef = useRef<THREE.Vector3>(
    new THREE.Vector3(...CAMERA_POSES[cameraPreset].position),
  )
  const desiredTargetRef = useRef<THREE.Vector3>(
    new THREE.Vector3(...CAMERA_POSES[cameraPreset].target),
  )

  const initializedRef = useRef<boolean>(false)

  useEffect(() => {
    const pose = CAMERA_POSES[cameraPreset]
    desiredPosRef.current.set(...pose.position)
    desiredTargetRef.current.set(...pose.target)

    if (!initializedRef.current && controlsRef.current) {
      camera.position.set(...pose.position)
      controlsRef.current.target.set(...pose.target)
      controlsRef.current.update()
      initializedRef.current = true
      isTransitioningRef.current = false
      return
    }

    initializedRef.current = true
    isTransitioningRef.current = true
  }, [camera, cameraPreset])

  useFrame((_, delta) => {
    if (!isTransitioningRef.current || !controlsRef.current) return

    const smoothLambda = 6.5
    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      desiredPosRef.current.x,
      smoothLambda,
      delta,
    )
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      desiredPosRef.current.y,
      smoothLambda,
      delta,
    )
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      desiredPosRef.current.z,
      smoothLambda,
      delta,
    )

    controlsRef.current.target.x = THREE.MathUtils.damp(
      controlsRef.current.target.x,
      desiredTargetRef.current.x,
      smoothLambda,
      delta,
    )
    controlsRef.current.target.y = THREE.MathUtils.damp(
      controlsRef.current.target.y,
      desiredTargetRef.current.y,
      smoothLambda,
      delta,
    )
    controlsRef.current.target.z = THREE.MathUtils.damp(
      controlsRef.current.target.z,
      desiredTargetRef.current.z,
      smoothLambda,
      delta,
    )

    controlsRef.current.update()

    const posDist = camera.position.distanceTo(desiredPosRef.current)
    const targetDist = controlsRef.current.target.distanceTo(desiredTargetRef.current)
    if (posDist < 0.015 && targetDist < 0.015) {
      camera.position.copy(desiredPosRef.current)
      controlsRef.current.target.copy(desiredTargetRef.current)
      controlsRef.current.update()
      isTransitioningRef.current = false
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={2.8}
      maxDistance={12.0}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI - 0.22}
      rotateSpeed={0.75}
      zoomSpeed={0.85}
      onStart={() => {
        isTransitioningRef.current = false
      }}
    />
  )
}

function GuitarNeckScene({
  chord,
  previousChord,
  transitionKey,
  cameraPreset,
  isPlaying,
  speed,
  currentBeat,
}: GuitarNeck3DProps) {
  const fretboardGeometry = useMemo(() => createTaperedFretboardGeometry(), [])
  const neckBackGeometry = useMemo(() => createRoundedNeckBackGeometry(), [])

  const fretboardTexture = useMemo(
    () => createWoodTexture('#1f1512', '#130c0a', '#35241e'),
    [],
  )
  const mahoganyTexture = useMemo(
    () => createWoodTexture('#5e3722', '#422415', '#7c4c31'),
    [],
  )
  const thumbGuideTexture = useMemo(() => createThumbGuideTexture(), [])

  const fingerTextures = useMemo<Record<FingerNumber, THREE.CanvasTexture | null>>(
    () => ({
      1: createFingerBadgeTexture(1, FINGER_PALETTE[1].hex),
      2: createFingerBadgeTexture(2, FINGER_PALETTE[2].hex),
      3: createFingerBadgeTexture(3, FINGER_PALETTE[3].hex),
      4: createFingerBadgeTexture(4, FINGER_PALETTE[4].hex),
    }),
    [],
  )

  useEffect(() => {
    return () => {
      fretboardGeometry.dispose()
      neckBackGeometry.dispose()
      fretboardTexture?.dispose()
      mahoganyTexture?.dispose()
      thumbGuideTexture?.dispose()
      fingerTextures[1]?.dispose()
      fingerTextures[2]?.dispose()
      fingerTextures[3]?.dispose()
      fingerTextures[4]?.dispose()
    }
  }, [
    fretboardGeometry,
    neckBackGeometry,
    fretboardTexture,
    mahoganyTexture,
    thumbGuideTexture,
    fingerTextures,
  ])

  const fretNumbers = useMemo(
    () => Array.from({ length: FRET_COUNT }, (_, idx) => idx + 1),
    [],
  )

  const bindingTop = useMemo(() => {
    const start = new THREE.Vector3(NUT_X, NUT_HALF_WIDTH + 0.008, -0.055)
    const end = new THREE.Vector3(FRETBOARD_END_X, END_HALF_WIDTH + 0.008, -0.055)
    return computeCylinderTransform(start, end)
  }, [])

  const bindingBottom = useMemo(() => {
    const start = new THREE.Vector3(NUT_X, -(NUT_HALF_WIDTH + 0.008), -0.055)
    const end = new THREE.Vector3(FRETBOARD_END_X, -(END_HALF_WIDTH + 0.008), -0.055)
    return computeCylinderTransform(start, end)
  }, [])

  const thumbGuideX = getFretCenterX(2, 0.42)
  const thumbGuideZ = -FRETBOARD_THICKNESS - getNeckDepthAtX(thumbGuideX) - 0.008

  return (
    <>
      <color attach="background" args={['#09090b']} />

      {/* Iluminación equilibrada para frente (diapasón/cuerdas) y reverso (pulgar) */}
      <ambientLight intensity={0.62} color="#f8fafc" />
      <hemisphereLight args={['#f8fafc', '#27272a', 0.45]} />
      <directionalLight
        position={[3.5, 6.0, 7.5]}
        intensity={1.35}
        color="#fff7ed"
      />
      <directionalLight
        position={[-4.5, 3.0, -6.5]}
        intensity={1.0}
        color="#e0f2fe"
      />
      <directionalLight
        position={[-5.0, -4.0, 4.0]}
        intensity={0.35}
        color="#f1f5f9"
      />

      <CameraRig cameraPreset={cameraPreset} />

      <group>
        {/* Diapasón oscuro de 12 trastes */}
        <mesh geometry={fretboardGeometry} receiveShadow>
          <meshStandardMaterial
            map={fretboardTexture ?? undefined}
            color="#261915"
            roughness={0.72}
            metalness={0.05}
          />
        </mesh>

        {/* Perfil trasero redondeado de caoba para la vista trasera y rotación libre */}
        <mesh geometry={neckBackGeometry}>
          <meshStandardMaterial
            map={mahoganyTexture ?? undefined}
            color="#6b3f28"
            roughness={0.54}
            metalness={0.06}
          />
        </mesh>

        {/* Guía visual de apoyo del pulgar en la parte trasera del mástil */}
        {thumbGuideTexture && (
          <mesh position={[thumbGuideX, 0.02, thumbGuideZ]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.56, 0.78]} />
            <meshBasicMaterial map={thumbGuideTexture} transparent depthWrite={false} />
          </mesh>
        )}

        {/* Filetes laterales claros (binding) */}
        <mesh position={bindingTop.position} quaternion={bindingTop.quaternion}>
          <boxGeometry args={[0.022, bindingTop.length, 0.13]} />
          <meshStandardMaterial color="#e7e0d2" roughness={0.45} metalness={0.05} />
        </mesh>
        <mesh position={bindingBottom.position} quaternion={bindingBottom.quaternion}>
          <boxGeometry args={[0.022, bindingBottom.length, 0.13]} />
          <meshStandardMaterial color="#e7e0d2" roughness={0.45} metalness={0.05} />
        </mesh>

        {/* Inicio del clavijero (headstock) inclinado levemente hacia atrás */}
        <group
          position={[NUT_X - HEADSTOCK_LENGTH / 2 - 0.01, 0, -0.2]}
          rotation={[0, -0.16, 0]}
        >
          <mesh>
            <boxGeometry
              args={[HEADSTOCK_LENGTH, NUT_HALF_WIDTH * 2.08, 0.18]}
            />
            <meshStandardMaterial
              map={mahoganyTexture ?? undefined}
              color="#4f2d1c"
              roughness={0.55}
              metalness={0.05}
            />
          </mesh>
          <mesh position={[0, 0, 0.095]}>
            <boxGeometry
              args={[HEADSTOCK_LENGTH, NUT_HALF_WIDTH * 2.08, 0.018]}
            />
            <meshStandardMaterial color="#181210" roughness={0.62} metalness={0.06} />
          </mesh>
        </group>

        {/* Cejilla (nut) clara de hueso/marfil */}
        <mesh position={[NUT_X, 0, 0.024]}>
          <boxGeometry args={[0.095, NUT_HALF_WIDTH * 2.02, 0.072]} />
          <meshStandardMaterial color="#f5f0e6" roughness={0.32} metalness={0.06} />
        </mesh>

        {/* 12 trastes metálicos con brillo suave */}
        {fretNumbers.map((fret) => {
          const x = getFretX(fret)
          const fretWidth = getHalfWidthAtX(x) * 2
          return (
            <mesh key={fret} position={[x, 0, 0.012]}>
              <cylinderGeometry args={[0.017, 0.017, fretWidth, 14]} />
              <meshStandardMaterial
                color="#e4e4e7"
                metalness={0.88}
                roughness={0.22}
              />
            </mesh>
          )
        })}

        {/* Inlays / puntos guía en trastes 3, 5, 7 y 9 */}
        {SINGLE_INLAY_FRETS.map((fret) => {
          const x = getFretCenterX(fret, 0.5)
          const topEdgeY = getHalfWidthAtX(x) + 0.02
          return (
            <group key={`inlay-${fret}`}>
              {/* Inlay frontal */}
              <mesh position={[x, 0, 0.009]}>
                <circleGeometry args={[0.075, 24]} />
                <meshStandardMaterial
                  color="#f1f5f9"
                  roughness={0.25}
                  metalness={0.18}
                />
              </mesh>
              {/* Punto lateral superior (visible en primera persona) */}
              <mesh position={[x, topEdgeY, -0.05]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.028, 16]} />
                <meshBasicMaterial color="#18181b" />
              </mesh>
            </group>
          )
        })}

        {/* Doble inlay / doble punto guía en el traste 12 */}
        {(() => {
          const x12 = getFretCenterX(DOUBLE_INLAY_FRET, 0.5)
          const topEdgeY = getHalfWidthAtX(x12) + 0.02
          return (
            <group>
              <mesh position={[x12, 0.25, 0.009]}>
                <circleGeometry args={[0.072, 24]} />
                <meshStandardMaterial
                  color="#f1f5f9"
                  roughness={0.25}
                  metalness={0.18}
                />
              </mesh>
              <mesh position={[x12, -0.25, 0.009]}>
                <circleGeometry args={[0.072, 24]} />
                <meshStandardMaterial
                  color="#f1f5f9"
                  roughness={0.25}
                  metalness={0.18}
                />
              </mesh>
              {/* Doble punto lateral superior en el traste 12 */}
              <mesh
                position={[x12 - 0.045, topEdgeY, -0.05]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <circleGeometry args={[0.024, 16]} />
                <meshBasicMaterial color="#18181b" />
              </mesh>
              <mesh
                position={[x12 + 0.045, topEdgeY, -0.05]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <circleGeometry args={[0.024, 16]} />
                <meshBasicMaterial color="#18181b" />
              </mesh>
            </group>
          )
        })()}

        {/* 6 cuerdas con grosores realistas y material bronce/acero */}
        {STRING_SPECS.map((spec) => (
          <AcousticStringMesh
            key={spec.number}
            spec={spec}
            isMuted={chord.mutedStrings.includes(spec.number)}
            isPlaying={isPlaying}
            speed={speed}
          />
        ))}

        {/* Marcadores 3D persistentes (dedos 1-4) con interpolación suave y resalte al cambiar */}
        {FINGER_NUMBERS.map((finger) => {
          const placement = chord.fingers.find((f) => f.finger === finger)
          const previousPlacement = previousChord?.fingers.find(
            (f) => f.finger === finger,
          )
          return (
            <AnimatedFingerMarker
              key={finger}
              finger={finger}
              placement={placement}
              previousPlacement={previousPlacement}
              transitionKey={transitionKey}
              texture={fingerTextures[finger]}
              isPlaying={isPlaying}
              speed={speed}
              currentBeat={currentBeat}
            />
          )
        })}

        {/* Indicadores de cuerdas al aire (aro verde) y muteadas (X roja) junto a la cejilla */}
        {ALL_STRINGS.map((str) => {
          const y = getStringYAtX(str, NUT_X)
          const indicatorX = NUT_X - 0.34
          const indicatorZ = 0.095
          const isOpen = chord.openStrings.includes(str)
          const isMuted = chord.mutedStrings.includes(str)

          if (isOpen) {
            return (
              <mesh key={`open-${str}`} position={[indicatorX, y, indicatorZ]}>
                <torusGeometry args={[0.064, 0.017, 16, 32]} />
                <meshStandardMaterial
                  color="#4ade80"
                  emissive="#22c55e"
                  emissiveIntensity={0.45}
                  roughness={0.28}
                  metalness={0.15}
                />
              </mesh>
            )
          }

          if (isMuted) {
            return (
              <group key={`muted-${str}`} position={[indicatorX, y, indicatorZ]}>
                <mesh rotation={[0, 0, Math.PI / 4]}>
                  <boxGeometry args={[0.145, 0.03, 0.024]} />
                  <meshStandardMaterial
                    color="#ef4444"
                    emissive="#dc2626"
                    emissiveIntensity={0.45}
                    roughness={0.32}
                    metalness={0.1}
                  />
                </mesh>
                <mesh rotation={[0, 0, -Math.PI / 4]}>
                  <boxGeometry args={[0.145, 0.03, 0.024]} />
                  <meshStandardMaterial
                    color="#ef4444"
                    emissive="#dc2626"
                    emissiveIntensity={0.45}
                    roughness={0.32}
                    metalness={0.1}
                  />
                </mesh>
              </group>
            )
          }

          return null
        })}
      </group>
    </>
  )
}

export function GuitarNeck3D(props: GuitarNeck3DProps) {
  return (
    <div className="h-full w-full touch-none">
      <Canvas
        dpr={[1, 2]}
        camera={{
          position: CAMERA_POSES.front.position,
          fov: 36,
          near: 0.1,
          far: 100,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
        }}
      >
        <GuitarNeckScene {...props} />
      </Canvas>
    </div>
  )
}

export default GuitarNeck3D
