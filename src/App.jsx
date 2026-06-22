import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Scene } from './components/Scene.jsx'
import { Hud } from './components/Hud.jsx'
import { Missions } from './components/Missions.jsx'
import { useStore, STAT_META, OVER_THRESHOLD } from './store.js'
import { asset } from './assets.js'

const NEED_MSG = {
  hunger: '배고파요…',
  happiness: '심심해요…',
  energy: '졸려요…',
  cleanliness: '씻고 싶어요…',
}
const WORLDS = [
  { id: asset('/bg/backdrop.jpg'), label: '거실' },
  { id: asset('/bg/meadow.jpg'), label: '초원' },
  { id: asset('/bg/plaza.jpg'), label: '광장' },
]
const PETS = [
  { id: 'golden', name: '골든', glb: asset('/dogs/animated/golden.glb'), thumb: asset('/dogs/golden.png') },
  { id: 'shiba', name: '시바', glb: asset('/dogs/animated/shiba.glb'), thumb: asset('/dogs/shiba.png') },
  { id: 'pome', name: '포메', glb: asset('/dogs/animated/pome.glb'), thumb: asset('/dogs/pome.png') },
]

// no face rig on the static models -> convey emotion with a status face emoji
function faceEmoji(stats, feeding) {
  if (feeding) return '😋'
  const { hunger, happiness, energy, cleanliness } = stats
  const min = Math.min(hunger, happiness, energy, cleanliness)
  if (hunger < 25) return '🥺'
  if (energy < 25) return '😴'
  if (cleanliness < 25) return '🫨'
  if (happiness < 25) return '😢'
  if (happiness >= 78 && min >= 50) return '🥰'
  if (happiness >= 60) return '😊'
  return '🙂'
}

export default function App() {
  const modelName = useStore((s) => s.modelName)
  const error = useStore((s) => s.error)
  const mood = useStore((s) => s.mood)
  const stats = useStore((s) => s.stats)
  const feeding = useStore((s) => s.feeding)
  const bgUrl = useStore((s) => s.bgUrl)
  const levelUp = useStore((s) => s.levelUp)
  const mode = useStore((s) => s.mode)
  const walkHud = useStore((s) => s.walkHud)
  const walkResult = useStore((s) => s.walkResult)
  const walkFx = useStore((s) => s.walkFx)
  const setModel = useStore((s) => s.setModel)
  const setError = useStore((s) => s.setError)
  const setBg = useStore((s) => s.setBg)
  const care = useStore((s) => s.care)
  const clearLevelUp = useStore((s) => s.clearLevelUp)
  const startWalk = useStore((s) => s.startWalk)
  const setWalkInput = useStore((s) => s.setWalkInput)
  const clearWalkResult = useStore((s) => s.clearWalkResult)
  const quitWalk = useStore((s) => s.quitWalk)
  const enterPark = useStore((s) => s.enterPark)
  const exitPark = useStore((s) => s.exitPark)

  const fileRef = useRef()
  const [particles, setParticles] = useState([])
  const [dragOver, setDragOver] = useState(false)
  const [toast, setToast] = useState(null)
  const [petMenuOpen, setPetMenuOpen] = useState(false)
  const [bgMenuOpen, setBgMenuOpen] = useState(false)
  const [gameMenuOpen, setGameMenuOpen] = useState(false)
  const [showParkHint, setShowParkHint] = useState(false)
  const [fx, setFx] = useState(null)

  // care decay loop (pauses during walk via store guard)
  useEffect(() => {
    if (import.meta.env.DEV) window.__store = useStore
    const id = setInterval(() => useStore.getState().tick(1), 1000)
    return () => clearInterval(id)
  }, [])

  // canvas measure nudge
  useEffect(() => {
    const fire = () => window.dispatchEvent(new Event('resize'))
    const t1 = setTimeout(fire, 60)
    const t2 = setTimeout(fire, 400)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [])

  // keyboard controls for the walk runner
  useEffect(() => {
    const down = (e) => {
      if (useStore.getState().mode !== 'walk') return
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setWalkInput(-1)
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setWalkInput(1)
    }
    const up = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(e.key)) setWalkInput(0)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [setWalkInput])

  // level-up toast
  useEffect(() => {
    if (!levelUp) return
    setToast(`🎉 Lv.${levelUp.level} · ${levelUp.title}!`)
    const t = setTimeout(() => {
      setToast(null)
      clearLevelUp()
    }, 2600)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelUp?.id])

  // show the park hint briefly on entering the park, then fade it out
  useEffect(() => {
    if (mode !== 'park') return
    setShowParkHint(true)
    const t = setTimeout(() => setShowParkHint(false), 4500)
    return () => clearTimeout(t)
  }, [mode])

  // flash a pickup effect (treat / wrong) during the walk runner
  useEffect(() => {
    if (!walkFx) return
    setFx(walkFx)
    const t = setTimeout(() => setFx(null), 720)
    return () => clearTimeout(t)
  }, [walkFx?.id])

  const loadFile = useCallback(
    (file) => {
      if (!file) return
      const n = file.name.toLowerCase()
      if (!(n.endsWith('.glb') || n.endsWith('.gltf'))) {
        setError('.glb / .gltf 파일만 올릴 수 있어요.')
        return
      }
      setModel(URL.createObjectURL(file), file.name)
    },
    [setModel, setError],
  )

  const spawn = (emoji, n) => {
    const items = Array.from({ length: n }, () => ({ id: Math.random(), x: Math.round((Math.random() - 0.5) * 90), emoji }))
    setParticles((p) => [...p, ...items])
    setTimeout(() => setParticles((p) => p.filter((x) => !items.includes(x))), 1200)
  }

  const doCare = (kind) => {
    const meta = STAT_META.find((m) => m.care === kind)
    const over = meta && stats[meta.key] >= OVER_THRESHOLD
    care(kind)
    if (over) spawn('💢', 2)
    else if (kind === 'play') spawn('❤️', 3)
    else if (kind === 'bath') spawn('🫧', 4)
    else if (kind === 'feed') spawn('💛', 3)
    else if (kind === 'rest') spawn('💤', 3)
  }

  const urgent = STAT_META.map((m) => ({ m, v: stats[m.key] }))
    .filter((x) => x.v < 25)
    .sort((a, b) => a.v - b.v)[0]
  const bubble = urgent ? NEED_MSG[urgent.m.key] : mood
  const face = faceEmoji(stats, feeding)
  const walking = mode === 'walk'
  const inPark = mode === 'park'

  return (
    <div
      className="app"
      onDragOver={(e) => {
        e.preventDefault()
        if (!walking) setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        if (!walking) loadFile(e.dataTransfer.files?.[0])
      }}
    >
      <Canvas shadows camera={{ position: [0, 4.0, 6.6], fov: 43 }} dpr={[1, 2]}>
        <Scene />
      </Canvas>

      <header className="brand">
        <div className="logo">펫타버스</div>
        <div className="tag">내 반려동물을 메타버스 세계에 그대로</div>
      </header>

      {!walking && (
        <>
          <div className="worlds">
            <button className="wbtn nav" onClick={inPark ? exitPark : enterPark} disabled={!modelName}>
              {inPark ? '🏠 집' : '🌳 공원'}
            </button>

            <div className="wdrop">
              <button
                className={'wbtn drop-toggle' + (gameMenuOpen ? ' open' : '')}
                onClick={() => {
                  setGameMenuOpen((o) => !o)
                  setBgMenuOpen(false)
                }}
                disabled={!modelName}
                aria-haspopup="true"
                aria-expanded={gameMenuOpen}
              >
                🎮 게임 ▾
              </button>
              {gameMenuOpen && (
                <div className="wdrop-panel">
                  <button
                    className="wdrop-item"
                    disabled={!modelName}
                    onClick={() => {
                      setGameMenuOpen(false)
                      startWalk()
                    }}
                  >
                    🦮 산책 달리기
                  </button>
                </div>
              )}
            </div>

            <div className="wdrop">
              <button
                className={'wbtn drop-toggle' + (bgMenuOpen ? ' open' : '')}
                onClick={() => {
                  setBgMenuOpen((o) => !o)
                  setGameMenuOpen(false)
                }}
                aria-haspopup="true"
                aria-expanded={bgMenuOpen}
              >
                🖼 배경 ▾
              </button>
              {bgMenuOpen && (
                <div className="wdrop-panel">
                  {WORLDS.map((w) => (
                    <button
                      key={w.id}
                      className={'wdrop-item' + (bgUrl === w.id ? ' on' : '')}
                      onClick={() => {
                        setBg(w.id)
                        setBgMenuOpen(false)
                      }}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {(bgMenuOpen || gameMenuOpen) && (
            <div
              className="wdrop-scrim"
              onClick={() => {
                setBgMenuOpen(false)
                setGameMenuOpen(false)
              }}
            />
          )}

          <div className="petmenu">
            <button className="petmenu-btn" onClick={() => setPetMenuOpen((o) => !o)} aria-label="메뉴">
              ☰
            </button>
            {petMenuOpen && (
              <>
                <div className="petmenu-scrim" onClick={() => setPetMenuOpen(false)} />
                <div className="petmenu-panel">
                  <div className="petmenu-title">강아지 선택</div>
                  <div className="menu-pets">
                    {PETS.map((p) => (
                      <button
                        key={p.id}
                        className={'pet-card' + (modelName === p.id ? ' on' : '')}
                        onClick={() => {
                          setModel(p.glb, p.id)
                          setPetMenuOpen(false)
                        }}
                      >
                        <img src={p.thumb} alt={p.name} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    className="petmenu-upload"
                    onClick={() => {
                      fileRef.current.click()
                      setPetMenuOpen(false)
                    }}
                  >
                    📤 내 펫 올리기
                  </button>
                </div>
              </>
            )}
          </div>

          {inPark && (
            <div className={'park-hint' + (showParkHint ? '' : ' hide')}>바닥 탭 → 이동 · 공 탭 → 쫓아가서 차기 ⚽🐾</div>
          )}

          {!modelName && !inPark && (
            <div className={'dropzone' + (dragOver ? ' over' : '')}>
              <div className="dz-card">
                <div className="dz-title">내 3D 펫을 올려보세요</div>
                <div className="dz-sub">.glb 파일을 끌어다 놓거나 버튼으로</div>
                <button className="btn primary" onClick={() => fileRef.current.click()}>
                  3D 모델 올리기
                </button>
              </div>
            </div>
          )}

          {modelName && !inPark && (
            <div className={'mood' + (urgent ? ' need' : '')}>
              <span className="mood-face" key={face}>{face}</span>
              <span className="mood-text">{bubble}</span>
            </div>
          )}

          <div className="particles">
            {particles.map((p) => (
              <span key={p.id} className="particle" style={{ left: p.x + 'px' }}>
                {p.emoji}
              </span>
            ))}
          </div>

          {!inPark && (
            <div className="dock">
              {STAT_META.map((m) => (
                <button key={m.care} className="btn care" onClick={() => doCare(m.care)} disabled={!modelName}>
                  {m.emoji}
                  <span className="lbl"> {m.careLabel}</span>
                </button>
              ))}
            </div>
          )}

          <Missions />
          <Hud />
        </>
      )}

      {walking && (
        <>
          {fx && (
            <>
              <div className={'walk-flash ' + fx.type} key={'flash' + fx.id} />
              <div className={'walk-fx ' + fx.type} key={'fx' + fx.id}>
                {fx.type === 'treat' ? '냠냠! +1 🦴' : '으웩! 💦'}
              </div>
            </>
          )}
          <div className="walk-top">
            ⏱ {walkHud.time}초 · 🦴 {walkHud.treats}
          </div>
          <button className="walk-exit" onClick={quitWalk}>
            ✕ 나가기
          </button>
          <div className="walk-hint">← → (또는 버튼)으로 좌우 이동 · 🦴 줍고 💧 피하기</div>
          <div className="walk-controls">
            <button
              className="walk-btn"
              onPointerDown={() => setWalkInput(-1)}
              onPointerUp={() => setWalkInput(0)}
              onPointerLeave={() => setWalkInput(0)}
            >
              ◀
            </button>
            <button
              className="walk-btn"
              onPointerDown={() => setWalkInput(1)}
              onPointerUp={() => setWalkInput(0)}
              onPointerLeave={() => setWalkInput(0)}
            >
              ▶
            </button>
          </div>
        </>
      )}

      {walkResult && (
        <div className="result-overlay">
          <div className="result-card">
            <div className="result-title">산책 완료! 🐾</div>
            <div className="result-line">🦴 간식 {walkResult.treats}개</div>
            <div className="result-line">＋{walkResult.xp} 교감 XP · 기분 UP</div>
            <button className="btn primary" onClick={clearWalkResult}>
              확인
            </button>
          </div>
        </div>
      )}

      {toast && <div className="levelup">{toast}</div>}
      {error && <div className="toast">{error}</div>}

      <input ref={fileRef} type="file" accept=".glb,.gltf" hidden onChange={(e) => loadFile(e.target.files?.[0])} />
    </div>
  )
}
