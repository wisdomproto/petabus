import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useAnimations, useTexture, ContactShadows } from '@react-three/drei'
import { Box3, Vector3, RepeatWrapping } from 'three'
import { SkeletonUtils } from 'three-stdlib'
import { useStore } from '../store.js'
import { asset } from '../assets.js'

const TARGET = 2.4
const MAX_X = 2.4
const SPEED = 12
const DURATION = 30
const SPAWN_Z = -26

// treat variety — shape + color picked at spawn (0=bone, 1=apple, 2=carrot, 3=cookie, 4=kibble)
const TREAT_KINDS = [
  { color: '#d8b46b' },
  { color: '#e3563b' },
  { color: '#f0902e' },
  { color: '#c98a44' },
  { color: '#88c057' },
]
function TreatGeo({ kind }) {
  switch (kind) {
    case 1:
      return <sphereGeometry args={[0.34, 18, 18]} />
    case 2:
      return <coneGeometry args={[0.3, 0.78, 16]} />
    case 3:
      return <cylinderGeometry args={[0.36, 0.36, 0.2, 20]} />
    case 4:
      return <icosahedronGeometry args={[0.36, 0]} />
    default:
      return <boxGeometry args={[0.5, 0.32, 0.72]} />
  }
}

function pickClip(names, keys) {
  if (!names || !names.length) return null
  const lower = names.map((n) => n.toLowerCase())
  for (const key of keys) {
    const i = lower.findIndex((n) => n.includes(key))
    if (i >= 0) return names[i]
  }
  return null
}

function RunnerDog({ url, xRef }) {
  const group = useRef()
  const { scene, animations } = useGLTF(url)
  const dog = useMemo(() => SkeletonUtils.clone(scene), [scene])
  const { actions, names } = useAnimations(animations, group)

  const fit = useMemo(() => {
    const box = new Box3().setFromObject(dog)
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    const maxDim = Math.max(size.x, size.y, size.z) || 1
    return { scale: TARGET / maxDim, offset: [-center.x, -box.min.y, -center.z] }
  }, [dog])

  useEffect(() => {
    const run = pickClip(names, ['gallop', 'run', 'walk', 'trot']) || names[0]
    const a = run && actions[run]
    if (a) a.reset().fadeIn(0.2).play()
    return () => {
      if (a) a.fadeOut(0.2)
    }
  }, [actions, names])

  useFrame((st) => {
    const g = group.current
    if (!g) return
    g.position.x += (xRef.current - g.position.x) * 0.2
    g.position.y = Math.abs(Math.sin(st.clock.elapsedTime * 11)) * 0.06
  })

  return (
    <group ref={group} scale={fit.scale} rotation={[0, Math.PI, 0]} dispose={null}>
      <group position={fit.offset}>
        <primitive object={dog} />
      </group>
    </group>
  )
}

export function WalkScene() {
  const url = useStore((s) => s.modelUrl)
  const setWalkHud = useStore((s) => s.setWalkHud)
  const endWalk = useStore((s) => s.endWalk)
  const floor = useTexture(asset('/bg/floor.png'))
  const { camera } = useThree()
  const itemsRef = useRef()
  const xRef = useRef(0)
  const game = useRef(null)
  const idRef = useRef(1)
  const [items, setItems] = useState([])

  useMemo(() => {
    floor.wrapS = floor.wrapT = RepeatWrapping
    floor.repeat.set(5, 14)
  }, [floor])

  useEffect(() => {
    const prev = { pos: camera.position.clone(), q: camera.quaternion.clone() }
    camera.position.set(0, 3.4, 7.6)
    camera.lookAt(0, 1, -6)
    game.current = { time: DURATION, treats: 0, splashes: 0, spawnT: 0, hudT: 0, ended: false, consumed: new Set() }
    xRef.current = 0
    return () => {
      camera.position.copy(prev.pos)
      camera.quaternion.copy(prev.q)
    }
  }, [camera])

  useFrame((st, dtRaw) => {
    const g = game.current
    if (!g || g.ended) return
    const dt = Math.min(dtRaw, 0.05)
    const now = st.clock.elapsedTime

    const dir = useStore.getState().walkInput
    xRef.current = Math.max(-MAX_X, Math.min(MAX_X, xRef.current + dir * 6.5 * dt))

    floor.offset.y -= SPEED * dt * 0.035

    g.spawnT += dt
    if (g.spawnT > 0.72) {
      g.spawnT = 0
      const id = idRef.current++
      const x = [-2, -1, 0, 1, 2][Math.floor(Math.random() * 5)]
      const type = Math.random() < 0.72 ? 'treat' : 'puddle'
      const kind = Math.floor(Math.random() * TREAT_KINDS.length)
      setItems((arr) => [
        ...arr.filter((it) => !g.consumed.has(it.id) && now - it.spawnT < 4),
        { id, x, type, kind, spawnT: now },
      ])
    }

    let collected = false
    const grp = itemsRef.current
    if (grp) {
      for (const child of grp.children) {
        const it = child.userData
        if (!it) continue
        // pickup pop: rise + scale up + fade out, then hide
        if (it.collectedAt != null) {
          const k = Math.min(1, (now - it.collectedAt) / 0.36)
          const baseY = it.type === 'treat' ? 0.5 : 0.06
          child.position.y = baseY + k * 1.4
          child.scale.setScalar((1 + k * 1.7) * (1 - k * 0.5))
          child.rotation.y += dt * 9
          if (child.material) child.material.opacity = 1 - k
          if (k >= 1) child.visible = false
          continue
        }
        const z = SPAWN_Z + SPEED * (now - it.spawnT)
        child.position.z = z
        if (it.type === 'treat') child.rotation.y += dt * 3
        if (z > -0.7 && z < 0.9 && Math.abs(it.x - xRef.current) < 1.05) {
          it.collectedAt = now
          g.consumed.add(it.id)
          if (it.type === 'treat') {
            g.treats++
            collected = true
          } else {
            g.splashes++
          }
          useStore.getState().pushWalkFx(it.type)
        }
      }
    }

    g.time -= dt
    g.hudT += dt
    if (g.hudT > 0.2 || collected) {
      g.hudT = 0
      setWalkHud({ time: Math.max(0, Math.ceil(g.time)), treats: g.treats })
    }
    if (g.time <= 0) {
      g.ended = true
      endWalk({ treats: g.treats, splashes: g.splashes })
    }
  })

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -8]} receiveShadow>
        <planeGeometry args={[18, 60]} />
        <meshStandardMaterial map={floor} color="#cfe3c7" roughness={1} />
      </mesh>

      <RunnerDog url={url} xRef={xRef} />
      <ContactShadows position={[0, 0.02, 0]} opacity={0.45} scale={10} blur={2.4} far={6} />

      <group ref={itemsRef}>
        {items.map((it) => (
          <mesh
            key={it.id}
            position={[it.x, it.type === 'treat' ? 0.5 : 0.04, SPAWN_Z]}
            userData={it}
            castShadow
          >
            {it.type === 'treat' ? (
              <TreatGeo kind={it.kind} />
            ) : (
              <cylinderGeometry args={[0.75, 0.75, 0.05, 22]} />
            )}
            <meshStandardMaterial
              color={it.type === 'treat' ? TREAT_KINDS[it.kind].color : '#6fa8dc'}
              roughness={0.6}
              metalness={0.05}
              transparent
              opacity={it.type === 'puddle' ? 0.7 : 1}
            />
          </mesh>
        ))}
      </group>
    </>
  )
}
