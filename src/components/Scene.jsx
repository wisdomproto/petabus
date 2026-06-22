import { Suspense } from 'react'
import { OrbitControls, ContactShadows, Sparkles } from '@react-three/drei'
import { Room } from './Room.jsx'
import { Pet } from './Pet.jsx'
import { Bowl } from './Bowl.jsx'
import { SafeEnvironment } from './SafeEnvironment.jsx'
import { WalkScene } from './WalkScene.jsx'
import { ParkScene } from './ParkScene.jsx'
import { ErrorBoundary } from './ErrorBoundary.jsx'
import { useStore } from '../store.js'

export function Scene() {
  const mode = useStore((s) => s.mode)
  const modelUrl = useStore((s) => s.modelUrl)
  const setModel = useStore((s) => s.setModel)
  const setError = useStore((s) => s.setError)

  return (
    <>
      <color attach="background" args={['#dfeef6']} />
      <hemisphereLight args={['#ffffff', '#b9a487', 0.35]} />
      <ambientLight intensity={0.12} />
      <directionalLight
        position={[5, 9, 6]}
        intensity={1.0}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />
      <directionalLight position={[-5, 4, -6]} intensity={0.35} color="#bcd6ff" />
      <SafeEnvironment />

      {mode === 'walk' ? (
        <Suspense fallback={null}>
          <WalkScene />
        </Suspense>
      ) : mode === 'park' ? (
        <Suspense fallback={null}>
          <ParkScene />
        </Suspense>
      ) : (
        <>
          <Suspense fallback={null}>
            <Room />
          </Suspense>
          <Bowl />
          <ContactShadows position={[0, 0.02, 0]} opacity={0.55} scale={16} blur={2.6} far={9} />
          <Sparkles count={50} scale={[13, 7, 13]} position={[0, 3.5, 0]} size={2.5} speed={0.25} opacity={0.5} color="#ffffff" />
          {modelUrl && (
            <ErrorBoundary
              resetKey={modelUrl}
              fallback={null}
              onError={() => {
                setError('이 모델을 불러오지 못했어요. 비압축 GLB 파일인지 확인해 주세요.')
                setModel(null, null)
              }}
            >
              <Suspense fallback={null}>
                <Pet url={modelUrl} />
              </Suspense>
            </ErrorBoundary>
          )}
          <OrbitControls
            enablePan={false}
            minDistance={3.5}
            maxDistance={14}
            minPolarAngle={Math.PI / 3.2}
            maxPolarAngle={Math.PI / 2.05}
            target={[0, 1.6, 0]}
          />
        </>
      )}
    </>
  )
}
