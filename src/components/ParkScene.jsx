import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useAnimations } from '@react-three/drei'
import { Box3, Vector3, CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { SkeletonUtils } from 'three-stdlib'
import { useStore } from '../store.js'
import { ErrorBoundary } from './ErrorBoundary.jsx'

const HALF = 18 // walkable half-extent (much bigger than before)
const GROUND = 46
const DOG_SIZE = 2.0
const clamp = (v) => Math.max(-HALF, Math.min(HALF, v))

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI
  if (d < -Math.PI) d += Math.PI * 2
  return a + d * t
}

// procedural grass texture (no external asset -> no load issues)
function makeGrassTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#82b352'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * 128
    const y = Math.random() * 128
    const g = 120 + Math.random() * 90
    ctx.fillStyle = `rgba(${50 + Math.random() * 40},${g},${40 + Math.random() * 30},0.45)`
    ctx.fillRect(x, y, 1.4, 2 + Math.random() * 3)
  }
  const tex = new CanvasTexture(c)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(14, 14)
  tex.colorSpace = SRGBColorSpace
  return tex
}

// camera tracks the dog at a fixed 3rd-person angle (stable, non-rotating world)
function FollowCamera({ dogRef }) {
  const { camera } = useThree()
  useEffect(() => {
    camera.position.set(0, 7, 11)
    camera.lookAt(0, 0.7, 0)
  }, [camera])
  useFrame(() => {
    const d = dogRef.current.pos
    camera.position.x += (d.x - camera.position.x) * 0.05
    camera.position.z += (d.z + 11 - camera.position.z) * 0.05
    camera.position.y += (7 - camera.position.y) * 0.05
    camera.lookAt(d.x, 0.7, d.z)
  })
  return null
}

function ParkDog({ url, dogRef, targetRef, ballsRef }) {
  const group = useRef()
  const { scene, animations } = useGLTF(url)
  // SkeletonUtils.clone properly clones the skinned mesh + skeleton so the park
  // dog is independent of the home Pet and its animation can play
  const dog = useMemo(() => SkeletonUtils.clone(scene), [scene])
  const { actions } = useAnimations(animations, group)
  const walk = useRef(null)
  const fit = useMemo(() => {
    const box = new Box3().setFromObject(dog)
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    const maxDim = Math.max(size.x, size.y, size.z) || 1
    dog.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return { scale: DOG_SIZE / maxDim, offset: [-center.x, -box.min.y, -center.z] }
  }, [dog])

  // the rigged dogs ship one clip (a walk cycle) -> play it, paused until moving
  useEffect(() => {
    const a = actions[Object.keys(actions)[0]]
    walk.current = a || null
    if (a) {
      a.reset().play()
      a.paused = true
      a.timeScale = 1.3
    }
  }, [actions])

  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const t = state.clock.elapsedTime
    const pos = dogRef.current.pos
    const tgt = targetRef.current
    let gx = pos.x
    let gz = pos.z
    if (tgt) {
      if (tgt.ball) {
        const b = ballsRef.current[tgt.idx]
        gx = b.pos.x
        gz = b.pos.z
      } else {
        gx = tgt.x
        gz = tgt.z
      }
    }
    const dx = gx - pos.x
    const dz = gz - pos.z
    const d = Math.hypot(dx, dz)
    let moving = false
    const stopDist = tgt && tgt.ball ? 0.55 : 0.16
    if (d > stopDist) {
      moving = true
      const step = Math.min(d, delta * 3.1)
      pos.x += (dx / d) * step
      pos.z += (dz / d) * step
      dogRef.current.heading = Math.atan2(dx, dz)
    }
    dogRef.current.moving = moving

    // real walk clip drives the legs; pause it when standing still
    if (walk.current) walk.current.paused = !moving

    const bob = moving ? 0 : Math.sin(t * 2.2) * 0.02 // gentle breathing when idle
    g.position.set(pos.x, bob, pos.z)
    g.rotation.y = lerpAngle(g.rotation.y, dogRef.current.heading, Math.min(1, delta * 9))
    g.scale.setScalar(fit.scale)
  })

  return (
    <group ref={group} dispose={null}>
      <group position={fit.offset}>
        <primitive object={dog} />
      </group>
    </group>
  )
}

// a ball the dog chases and kicks around
function Ball({ dogRef, ballsRef, idx, color, onTap }) {
  const ref = useRef()
  useFrame((state, delta) => {
    const b = ballsRef.current[idx]
    // integrate + friction
    b.pos.x += b.vel.x * delta
    b.pos.z += b.vel.z * delta
    b.vel.x *= 0.95
    b.vel.z *= 0.95
    // bounds bounce
    if (Math.abs(b.pos.x) > HALF) {
      b.pos.x = Math.sign(b.pos.x) * HALF
      b.vel.x *= -0.6
    }
    if (Math.abs(b.pos.z) > HALF) {
      b.pos.z = Math.sign(b.pos.z) * HALF
      b.vel.z *= -0.6
    }
    // dog kicks the ball when close
    const dp = dogRef.current.pos
    const dx = b.pos.x - dp.x
    const dz = b.pos.z - dp.z
    const dist = Math.hypot(dx, dz)
    if (dist < 0.85 && dogRef.current.moving) {
      const n = dist || 1
      const kick = 6.5
      b.vel.x += (dx / n) * kick
      b.vel.z += (dz / n) * kick
    }
    if (ref.current) {
      const speed = Math.hypot(b.vel.x, b.vel.z)
      const hop = Math.abs(Math.sin(state.clock.elapsedTime * 9)) * Math.min(0.25, speed * 0.04)
      ref.current.position.set(b.pos.x, 0.32 + hop, b.pos.z)
      ref.current.rotation.x += b.vel.z * delta * 1.5
      ref.current.rotation.z -= b.vel.x * delta * 1.5
    }
  })
  return (
    <mesh
      ref={ref}
      castShadow
      onPointerDown={(e) => {
        e.stopPropagation()
        onTap()
      }}
    >
      <sphereGeometry args={[0.32, 20, 20]} />
      <meshStandardMaterial color={color} roughness={0.5} />
    </mesh>
  )
}

function Tree({ position }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.18, 0.24, 1.2, 6]} />
        <meshStandardMaterial color="#8a5a3b" />
      </mesh>
      <mesh castShadow position={[0, 1.7, 0]}>
        <coneGeometry args={[0.95, 1.6, 8]} />
        <meshStandardMaterial color="#5aa64b" />
      </mesh>
      <mesh castShadow position={[0, 2.5, 0]}>
        <coneGeometry args={[0.7, 1.2, 8]} />
        <meshStandardMaterial color="#6cba59" />
      </mesh>
    </group>
  )
}

function Bush({ position }) {
  return (
    <mesh castShadow position={position}>
      <sphereGeometry args={[0.55, 10, 10]} />
      <meshStandardMaterial color="#6cae4f" />
    </mesh>
  )
}

function Bench({ position, rotation = 0 }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh castShadow position={[0, 0.35, 0]}>
        <boxGeometry args={[1.6, 0.1, 0.5]} />
        <meshStandardMaterial color="#c98b4a" />
      </mesh>
      <mesh castShadow position={[0, 0.6, -0.22]}>
        <boxGeometry args={[1.6, 0.4, 0.08]} />
        <meshStandardMaterial color="#c98b4a" />
      </mesh>
      <mesh castShadow position={[-0.65, 0.17, 0]}>
        <boxGeometry args={[0.1, 0.35, 0.5]} />
        <meshStandardMaterial color="#9c6b34" />
      </mesh>
      <mesh castShadow position={[0.65, 0.17, 0]}>
        <boxGeometry args={[0.1, 0.35, 0.5]} />
        <meshStandardMaterial color="#9c6b34" />
      </mesh>
    </group>
  )
}

function Pond({ position }) {
  return (
    <mesh position={[position[0], 0.03, position[1]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[2.4, 32]} />
      <meshStandardMaterial color="#5fb6e6" transparent opacity={0.85} metalness={0.1} roughness={0.3} />
    </mesh>
  )
}

function DogHouse({ position }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 0.45, 0]}>
        <boxGeometry args={[1.2, 0.9, 1.1]} />
        <meshStandardMaterial color="#caa06a" />
      </mesh>
      <mesh castShadow position={[0, 1.05, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.95, 0.6, 4]} />
        <meshStandardMaterial color="#b5532f" />
      </mesh>
      <mesh position={[0, 0.35, 0.56]}>
        <boxGeometry args={[0.5, 0.6, 0.05]} />
        <meshStandardMaterial color="#3a2a20" />
      </mesh>
    </group>
  )
}

// low picket fence around the play area
function Fence() {
  const posts = useMemo(() => {
    const list = []
    const step = 2.4
    for (let x = -HALF; x <= HALF; x += step) {
      list.push([x, -HALF], [x, HALF])
    }
    for (let z = -HALF + step; z < HALF; z += step) {
      list.push([-HALF, z], [HALF, z])
    }
    return list
  }, [])
  return (
    <group>
      {posts.map((p, i) => (
        <mesh key={i} position={[p[0], 0.45, p[1]]} castShadow>
          <boxGeometry args={[0.12, 0.9, 0.12]} />
          <meshStandardMaterial color="#e8e4d8" />
        </mesh>
      ))}
    </group>
  )
}

// props spread across the bigger map
const TREES = [
  [-15, -13], [14, -15], [-16, 6], [15, 12], [2, -16], [-8, 15],
  [9, 3], [-12, -4], [6, 14], [-3, -9], [16, -6], [-15, 16],
]
const BUSHES = [
  [-11, -7], [11, -3], [7, 9], [-5, -14], [13, 7], [-14, 2], [4, -6], [-9, 9],
]
const BALL_DEFS = [
  { pos: [4, -3], color: '#ff5a5a' },
  { pos: [-5, -1], color: '#4d9bff' },
  { pos: [7, 5], color: '#ffd23f' },
  { pos: [-4, 6], color: '#5ad17a' },
  { pos: [2, 9], color: '#ff8c42' },
  { pos: [-9, -5], color: '#c45cff' },
]

export function ParkScene() {
  const modelUrl = useStore((s) => s.modelUrl)
  const [target, setTarget] = useState(null)
  const grass = useMemo(makeGrassTexture, [])

  const dogRef = useRef({ pos: new Vector3(0, 0, 0), heading: 0, moving: false })
  const ballsRef = useRef(BALL_DEFS.map((b) => ({ pos: new Vector3(b.pos[0], 0, b.pos[1]), vel: new Vector3() })))
  const targetRef = useRef(null)

  const goTo = (x, z) => {
    const p = { x: clamp(x), z: clamp(z), ball: false }
    targetRef.current = p
    setTarget(p)
  }
  const fetchBall = (idx) => {
    const p = { ball: true, idx }
    targetRef.current = p
    setTarget({ ball: true })
  }

  return (
    <>
      <FollowCamera dogRef={dogRef} />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onPointerDown={(e) => {
          e.stopPropagation()
          goTo(e.point.x, e.point.z)
        }}
      >
        <planeGeometry args={[GROUND, GROUND]} />
        <meshStandardMaterial map={grass} />
      </mesh>

      {target && !target.ball && (
        <mesh position={[target.x, 0.04, target.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.28, 0.42, 24]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
        </mesh>
      )}

      <Fence />
      {TREES.map((p, i) => (
        <Tree key={i} position={[p[0], 0, p[1]]} />
      ))}
      {BUSHES.map((p, i) => (
        <Bush key={i} position={[p[0], 0.4, p[1]]} />
      ))}
      <Bench position={[5.5, 0, 5]} rotation={-0.4} />
      <Pond position={[-7, 7]} />
      <DogHouse position={[-7, 0, -6]} />

      {BALL_DEFS.map((b, i) => (
        <Ball key={i} idx={i} color={b.color} dogRef={dogRef} ballsRef={ballsRef} onTap={() => fetchBall(i)} />
      ))}

      {modelUrl && (
        <ErrorBoundary resetKey={modelUrl} fallback={null} onError={() => {}}>
          <ParkDog url={modelUrl} dogRef={dogRef} targetRef={targetRef} ballsRef={ballsRef} />
        </ErrorBoundary>
      )}
    </>
  )
}
