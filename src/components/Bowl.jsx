import { useStore } from '../store.js'

export function Bowl() {
  const feeding = useStore((s) => s.feeding)
  if (!feeding) return null
  return (
    <group position={[0, 0.6, 1.45]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.5, 0.38, 0.3, 24]} />
        <meshStandardMaterial color="#cf5a3a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.12, 0]} scale={[1, 0.5, 1]} castShadow>
        <sphereGeometry args={[0.42, 18, 12]} />
        <meshStandardMaterial color="#7a4a22" roughness={1} />
      </mesh>
    </group>
  )
}
