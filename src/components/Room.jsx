import { useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import { RepeatWrapping } from 'three'
import { asset } from '../assets.js'

export function Room() {
  const floor = useTexture(asset('/bg/floor.png'))
  useMemo(() => {
    floor.wrapS = floor.wrapT = RepeatWrapping
    floor.repeat.set(8, 8)
  }, [floor])

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial map={floor} color="#ffffff" roughness={0.9} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <circleGeometry args={[2.7, 48]} />
        <meshStandardMaterial color="#bfd6c2" roughness={1} />
      </mesh>

      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.35, 1.5, 0.5, 48]} />
        <meshStandardMaterial color="#8fb3dc" roughness={0.9} />
      </mesh>
    </group>
  )
}
