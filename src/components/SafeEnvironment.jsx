import { Suspense, useEffect } from 'react'
import { useTexture } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { EquirectangularReflectionMapping, SRGBColorSpace } from 'three'
import { ErrorBoundary } from './ErrorBoundary.jsx'
import { useStore } from '../store.js'

// Sets a 360 equirectangular image directly as scene.background + environment.
// We avoid drei's <Environment background> because EnvironmentCube throws
// asynchronously on some LDR jpgs (error escapes React error boundaries and
// makes R3F recreate the whole scene in a loop). useTexture is the same loader
// the floor uses, so this path is reliable.
function Backdrop({ url }) {
  const tex = useTexture(url)
  const scene = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    tex.mapping = EquirectangularReflectionMapping
    tex.colorSpace = SRGBColorSpace
    tex.anisotropy = gl.capabilities.getMaxAnisotropy()
    tex.needsUpdate = true
    scene.background = tex
    scene.environment = tex
    // slight depth-of-field blur on the backdrop only (keeps the dog sharp and
    // hides the low-res equirect's pixelation)
    scene.backgroundBlurriness = 0.04
    scene.environmentIntensity = 0.55
    return () => {
      if (scene.background === tex) scene.background = null
      if (scene.environment === tex) scene.environment = null
    }
  }, [tex, scene, gl])
  return null
}

export function SafeEnvironment() {
  const bgUrl = useStore((s) => s.bgUrl)
  return (
    <ErrorBoundary resetKey={bgUrl} fallback={<ambientLight intensity={0.8} />}>
      <Suspense fallback={null}>
        <Backdrop url={bgUrl} />
      </Suspense>
    </ErrorBoundary>
  )
}
