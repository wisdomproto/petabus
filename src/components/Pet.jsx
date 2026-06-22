import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useAnimations } from '@react-three/drei'
import { Box3, Vector3, LoopOnce } from 'three'
import { useStore } from '../store.js'

const PEDESTAL_TOP = 0.5
const TARGET_SIZE = 2.6
const CENTER_X = 0.12 // nudge right; the model's mass sits slightly left of its bbox center

export function Pet({ url }) {
  const group = useRef()
  const { scene, animations } = useGLTF(url)
  const { actions, names } = useAnimations(animations, group)
  const reaction = useStore((s) => s.reaction)

  // Compute scale + a centering offset WITHOUT mutating the cached scene
  // (so the same GLB can also be used by the walk runner). The inner group
  // applies the offset; the outer group sits on the pedestal.
  const fit = useMemo(() => {
    const box = new Box3().setFromObject(scene)
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    const maxDim = Math.max(size.x, size.y, size.z) || 1
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return { scale: TARGET_SIZE / maxDim, offset: [-center.x, -box.min.y, -center.z] }
  }, [scene])

  // these rigged dogs ship a single "walk" clip and no idle. In the home view we
  // keep the dog in its rest pose + procedural breathing (playing walk here would
  // look like marching in place), so only auto-play a clip if a real idle exists.
  const idleName = useMemo(() => pickClip(names, ['idle', 'breath', 'stand']), [names])
  const happyName = useMemo(() => pickClip(names, ['jump', 'happy', 'wag', 'excit', 'play', 'gallop']), [names])
  const eatName = useMemo(() => pickClip(names, ['eat', 'feed', 'chew', 'lick']), [names])
  // note: avoid 'lay' — it false-matches the rigged walk clip "...baseLAYer"
  const restName = useMemo(() => pickClip(names, ['headlow', 'idle_2', 'sleep', 'rest']), [names])
  const hasClips = !!idleName // only damp the procedural motion when a real idle clip is playing

  useEffect(() => {
    const idle = idleName && actions[idleName]
    if (idle) idle.reset().fadeIn(0.3).play()
    return () => {
      if (idle) idle.fadeOut(0.2)
    }
  }, [actions, idleName])

  const proc = useRef({ petT: 0, feedT: 0, bathT: 0, annoyT: 0, spinFrom: null, spinT: 0 })

  useEffect(() => {
    if (!reaction.type) return
    const p = proc.current
    const now = performance.now()
    const idle = idleName && actions[idleName]
    if (reaction.type === 'pet') {
      if (happyName && happyName !== idleName && actions[happyName]) playOnce(actions[happyName], idle)
      p.petT = now
    } else if (reaction.type === 'feed') {
      if (eatName && eatName !== idleName && actions[eatName]) playOnce(actions[eatName], idle)
      p.feedT = now
    } else if (reaction.type === 'rest') {
      if (restName && restName !== idleName && actions[restName]) playOnce(actions[restName], idle, 2200)
    } else if (reaction.type === 'bath') {
      p.bathT = now
    } else if (reaction.type === 'annoy') {
      p.annoyT = now
    } else if (reaction.type === 'spin') {
      p.spinFrom = group.current ? group.current.rotation.y : 0
      p.spinT = 0
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reaction.id])

  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const t = state.clock.elapsedTime
    const p = proc.current
    const now = performance.now()
    const st = useStore.getState().stats
    const avg = (st.hunger + st.happiness + st.energy + st.cleanliness) / 4

    // emotion factors -------------------------------------------------------
    // happy: ramps in as happiness rises past ~55 -> drives the tail wiggle
    const happy = Math.max(0, (st.happiness - 55) / 45)
    // sad: hungry OR generally low stats -> droop & slump (배고프면 슬퍼함)
    const hungrySad = st.hunger < 32 ? (32 - st.hunger) / 32 : 0
    const lowSad = avg < 32 ? (32 - avg) / 32 : 0
    const sad = Math.min(1, Math.max(hungrySad, lowSad))
    const lively = (hasClips ? 0.4 : 1) * (1 - sad * 0.7)

    // breathing — slower & shallower when sad
    const br = t * (2.2 - sad * 0.9)
    let sy = 1 + Math.sin(br) * (0.02 - sad * 0.006)
    let sxz = 1 - Math.sin(br) * (0.012 - sad * 0.004)
    let lift = -sad * 0.12 // sink down when sad
    let rotZ = Math.sin(t * 1.1) * 0.04 * lively
    let rotX = sad * 0.26 // nose/head droop when sad
    let rotY = 0

    // idle happy hops (suppressed when sad)
    const energyHop = 0.45 + (st.happiness / 100) * 0.9
    const cycle = 3.4 / Math.max(0.5, energyHop)
    if (sad < 0.5 && t % cycle < 0.5) {
      const h = Math.sin(((t % cycle) / 0.5) * Math.PI)
      lift += h * 0.2 * lively
      sy += h * 0.08 * (hasClips ? 0.5 : 1)
      sxz -= h * 0.05
    }

    // tail-wag proxy: an excited side-to-side body wiggle while happy
    if (happy > 0.02 && sad < 0.4) {
      const w = happy * (1 - sad)
      rotY += Math.sin(t * 14) * 0.05 * w
      rotZ += Math.sin(t * 14 + 1) * 0.02 * w
    }

    // pet (쓰다듬기 / 기분좋아): two joyful bounces + a vigorous tail wag
    if (p.petT) {
      const e = (now - p.petT) / 1000
      if (e >= 1) p.petT = 0
      else {
        const hop = Math.abs(Math.sin(e * Math.PI * 2)) // two bounces
        lift += hop * 0.4
        sy += hop * 0.1
        sxz -= hop * 0.07
        rotY += Math.sin(e * Math.PI * 12) * 0.15 * (1 - e * 0.4)
      }
    }
    // feed (밥먹는 장면): dip head to the bowl, munch in place, lift, then happy
    if (p.feedT) {
      const e = (now - p.feedT) / 2000
      if (e >= 1) {
        p.feedT = 0
        p.petT = now // 밥 먹고 좋아함 -> chain into the happy bounce
      } else {
        let down
        if (e < 0.16) down = e / 0.16 // lower the head
        else if (e < 0.84) down = 1 // keep head down at the bowl
        else down = (1 - e) / 0.16 // lift the head back up
        rotX += down * 0.42
        lift -= down * 0.05
        if (e > 0.16 && e < 0.84) {
          const chew = Math.sin((e - 0.16) * Math.PI * 20) // quick munching bobs
          rotX += chew * 0.045
          lift += chew * 0.012
        }
      }
    }
    if (p.bathT) {
      const e = (now - p.bathT) / 1300
      if (e >= 1) p.bathT = 0
      else rotZ += Math.sin(e * Math.PI * 9) * 0.2 * (1 - e)
    }

    if (p.annoyT) {
      const e = (now - p.annoyT) / 800
      if (e >= 1) p.annoyT = 0
      else {
        rotY += Math.sin(e * Math.PI * 6) * 0.3 * (1 - e)
        rotX += 0.06
      }
    }
    if (p.spinFrom !== null) {
      p.spinT += delta
      const e = Math.min(1, p.spinT / 0.9)
      rotY = p.spinFrom + easeInOut(e) * Math.PI * 2
      if (e >= 1) p.spinFrom = null
    }

    g.position.set(CENTER_X, PEDESTAL_TOP + lift, 0)
    g.scale.set(fit.scale * sxz, fit.scale * sy, fit.scale * sxz)
    g.rotation.z = rotZ
    g.rotation.x = rotX
    g.rotation.y = rotY
  })

  return (
    <group ref={group} scale={fit.scale} position={[0, PEDESTAL_TOP, 0]} dispose={null}>
      <group position={fit.offset}>
        <primitive object={scene} />
      </group>
    </group>
  )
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

function playOnce(action, idle, holdMs) {
  if (idle) idle.fadeOut(0.2)
  action.reset()
  action.setLoop(LoopOnce, 1)
  action.clampWhenFinished = true
  action.fadeIn(0.15).play()
  const dur = holdMs || Math.max(400, action.getClip().duration * 1000)
  setTimeout(() => {
    if (idle) idle.reset().fadeIn(0.3).play()
  }, dur)
}

function easeInOut(x) {
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}
