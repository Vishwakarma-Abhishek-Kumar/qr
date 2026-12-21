import { forwardRef, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'

/** The explorer: a small hover-rover. Faces +z, y is up. `speed` is read every frame. */
export const Rover = forwardRef<THREE.Group, { speedRef: React.RefObject<number>; steerRef: React.RefObject<number> }>(function Rover({ speedRef, steerRef }, ref) {
  const body = useRef<THREE.Group>(null)
  const glow = useRef<THREE.MeshStandardMaterial>(null)
  const light = useRef<THREE.MeshStandardMaterial>(null)
  const fins = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const sp = speedRef.current ?? 0
    const st = steerRef.current ?? 0
    if (body.current) {
      body.current.position.y = 0.75 + Math.sin(t * 3.2) * 0.06
      body.current.rotation.x = THREE.MathUtils.damp(body.current.rotation.x, -sp * 0.018, 6, dt)
      body.current.rotation.z = THREE.MathUtils.damp(body.current.rotation.z, -st * 0.22 * Math.min(1, Math.abs(sp) / 3), 6, dt)
    }
    if (glow.current) glow.current.emissiveIntensity = 1.4 + Math.min(Math.abs(sp) / 4, 2.2) + Math.sin(t * 20) * 0.15
    if (light.current) light.current.emissiveIntensity = Math.sin(t * 4) > 0.6 ? 4 : 0.4
    if (fins.current) fins.current.rotation.y = THREE.MathUtils.damp(fins.current.rotation.y, st * 0.35, 8, dt)
  })
  return (
    <group ref={ref}>
      <group ref={body}>
        {/* hull */}
        <RoundedBox args={[1.0, 0.42, 1.45]} radius={0.18} smoothness={3} castShadow>
          <meshStandardMaterial color="#f8fafc" roughness={0.35} metalness={0.1} />
        </RoundedBox>
        {/* racing stripe */}
        <mesh position={[0, 0.215, 0]}>
          <boxGeometry args={[0.22, 0.02, 1.3]} />
          <meshStandardMaterial color="#ff7a45" roughness={0.4} />
        </mesh>
        {/* cockpit dome */}
        <mesh position={[0, 0.22, 0.12]} castShadow>
          <sphereGeometry args={[0.36, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial color="#8fe8f0" roughness={0.05} metalness={0.1} transmission={0} transparent opacity={0.75} clearcoat={1} />
        </mesh>
        {/* side pods */}
        {[-0.62, 0.62].map((x) => (
          <group key={x} position={[x, -0.08, -0.1]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <capsuleGeometry args={[0.14, 0.75, 4, 10]} />
              <meshStandardMaterial color="#1e293b" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0, -0.52]}>
              <cylinderGeometry args={[0.1, 0.1, 0.05, 12]} />
              <meshStandardMaterial ref={x < 0 ? glow : undefined} color="#7ef9ff" emissive="#3fe0f0" emissiveIntensity={1.6} toneMapped={false} />
            </mesh>
          </group>
        ))}
        {/* under-glow */}
        <mesh position={[0, -0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.55, 20]} />
          <meshBasicMaterial color="#5ff0ff" transparent opacity={0.4} toneMapped={false} depthWrite={false} />
        </mesh>
        {/* tail fins */}
        <group ref={fins} position={[0, 0.2, -0.62]}>
          <mesh castShadow>
            <boxGeometry args={[0.05, 0.35, 0.3]} />
            <meshStandardMaterial color="#ff7a45" />
          </mesh>
        </group>
        {/* antenna */}
        <mesh position={[0.3, 0.5, -0.4]}>
          <cylinderGeometry args={[0.012, 0.012, 0.6, 4]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh position={[0.3, 0.82, -0.4]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial ref={light} color="#f43f5e" emissive="#f43f5e" emissiveIntensity={2} toneMapped={false} />
        </mesh>
        {/* headlights */}
        {[-0.28, 0.28].map((x) => (
          <mesh key={x} position={[x, 0.02, 0.73]}>
            <boxGeometry args={[0.18, 0.08, 0.02]} />
            <meshStandardMaterial color="#fff" emissive="#fef9c3" emissiveIntensity={3} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {/* soft contact shadow blob */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.75, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </group>
  )
})
