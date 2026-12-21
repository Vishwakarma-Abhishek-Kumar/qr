import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { merge, paint } from './scenery'
import { rng, type LandmarkKind } from './terrain'

/*
 * Landmarks as detailed miniatures: real-world proportions and parts, physically based
 * materials (wood, brass, glass, brick, felt), all built in code. Local space: y is up,
 * +z faces the landing pad. Footprint is about 2.2 units across.
 */

type MatOpts = { r?: number; m?: number; flat?: boolean; map?: THREE.Texture; side?: THREE.Side }
const Mat = ({ c, r = 0.7, m = 0, flat = false, map, side }: { c: string } & MatOpts) => (
  <meshStandardMaterial color={c} roughness={r} metalness={m} flatShading={flat} map={map} side={side} />
)
const Glow = ({ c, i = 2.2 }: { c: string; i?: number }) => <meshStandardMaterial color={c} emissive={c} emissiveIntensity={i} toneMapped={false} />

/* materials people recognise */
const WOOD = { c: '#7a4a2e', r: 0.45 }
const DARKWOOD = { c: '#4a2c1a', r: 0.4 }
const BRASS = { c: '#d4a64a', r: 0.25, m: 0.9 }
const CHROME = { c: '#e3e7ec', r: 0.15, m: 1 }
const GOLD = { c: '#f2c35b', r: 0.18, m: 1 }
const PAINT = { c: '#fbf7ef', r: 0.55 }

/* ───────── procedural textures (drawn once, shared) ───────── */

const texCache = new Map<string, THREE.CanvasTexture>()
function canvasTex(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const hit = texCache.get(key)
  if (hit) return hit
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  t.anisotropy = 4
  texCache.set(key, t)
  return t
}
const brickTex = () =>
  canvasTex(
    'brick',
    256,
    256,
    (c) => {
      const r = rng(3)
      c.fillStyle = '#d9cbb4'
      c.fillRect(0, 0, 256, 256)
      const bh = 32
      for (let y = 0; y < 8; y++)
        for (let x = -1; x < 5; x++) {
          const ox = (y % 2) * 32
          const tone = 150 + Math.floor(r() * 40)
          c.fillStyle = `rgb(${tone + 25},${Math.floor(tone * 0.48)},${Math.floor(tone * 0.36)})`
          c.fillRect(x * 64 + ox + 3, y * bh + 3, 58, bh - 6)
        }
    },
    [2, 1],
  )
const plankTex = () =>
  canvasTex('plank', 256, 256, (c) => {
    const r = rng(9)
    for (let i = 0; i < 8; i++) {
      const t = 95 + Math.floor(r() * 30)
      c.fillStyle = `rgb(${t + 40},${Math.floor(t * 0.62)},${Math.floor(t * 0.38)})`
      c.fillRect(0, i * 32, 256, 30)
      c.fillStyle = 'rgba(40,20,10,.35)'
      c.fillRect(0, i * 32 + 30, 256, 2)
      c.strokeStyle = 'rgba(60,30,10,.18)'
      for (let g = 0; g < 4; g++) {
        c.beginPath()
        c.moveTo(0, i * 32 + 6 + g * 6)
        c.bezierCurveTo(80, i * 32 + 2 + g * 7, 170, i * 32 + 10 + g * 5, 256, i * 32 + 5 + g * 6)
        c.stroke()
      }
    }
  })
const grilleTex = () =>
  canvasTex('grille', 128, 128, (c) => {
    c.fillStyle = '#e8dcc2'
    c.fillRect(0, 0, 128, 128)
    c.fillStyle = 'rgba(90,60,30,.35)'
    for (let y = 0; y < 128; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < 128; x += 4) c.fillRect(x, y, 2, 2)
  })
const pitchTex = () =>
  canvasTex('pitch', 256, 256, (c) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#3f9d4b' : '#4db35a'
      c.fillRect(i * 32, 0, 32, 256)
    }
    c.strokeStyle = '#f4fff4'
    c.lineWidth = 3
    c.strokeRect(46, 62, 164, 132)
    c.beginPath()
    c.moveTo(128, 62)
    c.lineTo(128, 194)
    c.stroke()
    c.beginPath()
    c.arc(128, 128, 22, 0, Math.PI * 2)
    c.stroke()
    c.strokeRect(46, 100, 22, 56)
    c.strokeRect(188, 100, 22, 56)
  })
const thatchTex = () =>
  canvasTex(
    'thatch',
    128,
    128,
    (c) => {
      const r = rng(21)
      c.fillStyle = '#c9a05a'
      c.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 500; i++) {
        const t = 150 + Math.floor(r() * 70)
        c.strokeStyle = `rgba(${t},${Math.floor(t * 0.75)},${Math.floor(t * 0.4)},.8)`
        const x = r() * 128
        const y = r() * 128
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + (r() - 0.5) * 3, y + 10 + r() * 14)
        c.stroke()
      }
    },
    [3, 1],
  )

/** A low stone plinth every landmark stands on, with a band of the project's colour. */
function Plinth({ r, hue, c = '#efe3c8' }: { r: number; hue: string; c?: string }) {
  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[r, r + 0.08, 0.16, 48]} />
        <Mat c={c} r={0.6} />
      </mesh>
      <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r - 0.01, 0.03, 8, 64]} />
        <Mat c={hue} r={0.35} m={0.2} />
      </mesh>
    </group>
  )
}

/* ───────── Dhun: a walnut 1950s valve radio, broadcasting ───────── */

function Radio({ hue }: { hue: string }) {
  const rings = useRef<THREE.Group>(null)
  const needle = useRef<THREE.Mesh>(null)
  const cone = useRef<THREE.Group>(null)
  const notes = useRef<THREE.Group>(null)
  const tip = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    rings.current?.children.forEach((c, i) => {
      const p = (t * 0.6 + i / 3) % 1
      c.scale.setScalar(0.4 + p * 3.2)
      ;((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.6
    })
    if (needle.current) needle.current.position.x = 0.55 + Math.sin(t * 0.4) * 0.3
    if (cone.current) cone.current.scale.setScalar(1 + Math.max(0, Math.sin(t * 9)) * 0.05)
    notes.current?.children.forEach((c, i) => {
      const p = (t * 0.32 + i / 3) % 1
      c.position.set(-0.5 + Math.sin(p * 5 + i) * 0.35, 1.2 + p * 2.6, 0.9)
      c.rotation.z = Math.sin(p * 4 + i) * 0.4
      c.scale.setScalar(Math.max(0.001, Math.sin(p * Math.PI) * 1.1))
    })
    if (tip.current) tip.current.emissiveIntensity = 1.5 + Math.sin(t * 6) * 1.2
  })
  const plank = plankTex()
  const grille = grilleTex()
  return (
    <group>
      <Plinth r={1.7} hue={hue} />
      {/* cabinet with rounded shoulders */}
      <RoundedBox args={[2.5, 1.75, 1.15]} radius={0.22} smoothness={5} position={[0, 1.04, -0.05]} castShadow receiveShadow>
        <Mat c="#c08a5c" r={0.35} map={plank} />
      </RoundedBox>
      {/* chrome trim around the face */}
      <RoundedBox args={[2.3, 1.5, 0.05]} radius={0.12} smoothness={4} position={[0, 1.04, 0.53]}>
        <Mat {...CHROME} />
      </RoundedBox>
      <RoundedBox args={[2.2, 1.4, 0.06]} radius={0.1} smoothness={4} position={[0, 1.04, 0.55]}>
        <Mat {...DARKWOOD} />
      </RoundedBox>
      {/* speaker cloth and brass rings */}
      <mesh position={[-0.5, 1.02, 0.59]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.5, 0.5, 0.02, 40]} />
        <Mat c="#e8dcc2" r={1} map={grille} />
      </mesh>
      <group ref={cone} position={[-0.5, 1.02, 0.6]}>
        {[0.46, 0.33, 0.2].map((r) => (
          <mesh key={r}>
            <torusGeometry args={[r, 0.012, 6, 40]} />
            <Mat {...BRASS} />
          </mesh>
        ))}
      </group>
      {/* tuning dial: warm-lit scale behind glass, with a moving needle */}
      <mesh position={[0.55, 1.32, 0.59]}>
        <boxGeometry args={[0.9, 0.36, 0.02]} />
        <Glow c="#ffd98a" i={1.3} />
      </mesh>
      {[-0.3, -0.15, 0, 0.15, 0.3].map((x) => (
        <mesh key={x} position={[0.55 + x, 1.32, 0.605]}>
          <boxGeometry args={[0.012, 0.16, 0.005]} />
          <Mat c="#5a3a1a" />
        </mesh>
      ))}
      <mesh ref={needle} position={[0.55, 1.32, 0.612]}>
        <boxGeometry args={[0.02, 0.3, 0.006]} />
        <Glow c="#ff4d3d" i={1.6} />
      </mesh>
      <mesh position={[0.55, 1.32, 0.62]}>
        <boxGeometry args={[0.92, 0.38, 0.01]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.12} roughness={0.05} metalness={0.2} />
      </mesh>
      {/* bakelite knobs with brass caps */}
      {[0.3, 0.8].map((x) => (
        <group key={x} position={[x, 0.72, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.13, 0.15, 0.12, 24]} />
            <Mat c="#2a1a10" r={0.25} />
          </mesh>
          <mesh position={[0, -0.065, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.02, 20]} />
            <Mat {...BRASS} />
          </mesh>
        </group>
      ))}
      {/* the project's colour as a pin-stripe */}
      <mesh position={[0, 0.48, 0.6]}>
        <boxGeometry args={[2.0, 0.04, 0.02]} />
        <Mat c={hue} r={0.3} />
      </mesh>
      {/* carry handle */}
      <mesh position={[0, 1.93, -0.05]} castShadow>
        <torusGeometry args={[0.55, 0.06, 12, 32, Math.PI]} />
        <Mat c="#3b2416" r={0.5} />
      </mesh>
      {/* brass feet */}
      {[-1, 1].map((x) => (
        <mesh key={x} position={[x * 1.0, 0.2, 0.3]}>
          <cylinderGeometry args={[0.08, 0.1, 0.1, 12]} />
          <Mat {...BRASS} />
        </mesh>
      ))}
      {/* telescopic chrome antenna */}
      <group position={[0.95, 1.9, -0.25]} rotation={[0, 0, -0.32]}>
        {[0.035, 0.026, 0.018].map((r, i) => (
          <mesh key={r} position={[0, 0.4 + i * 0.75, 0]} castShadow>
            <cylinderGeometry args={[r, r, 0.8, 10]} />
            <Mat {...CHROME} />
          </mesh>
        ))}
        <mesh position={[0, 2.35, 0]}>
          <sphereGeometry args={[0.07, 14, 12]} />
          <meshStandardMaterial ref={tip} color={hue} emissive={hue} emissiveIntensity={2} toneMapped={false} />
        </mesh>
        <group ref={rings} position={[0, 2.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i}>
              <torusGeometry args={[0.4, 0.02, 6, 40]} />
              <meshBasicMaterial color={hue} transparent opacity={0.5} toneMapped={false} depthWrite={false} />
            </mesh>
          ))}
        </group>
      </group>
      {/* music notes drifting out of the speaker */}
      <group ref={notes}>
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <mesh rotation={[0, 0, 0.4]} scale={[1.3, 1, 0.6]}>
              <sphereGeometry args={[0.08, 12, 10]} />
              <Mat c={i % 2 ? hue : '#fff6e5'} r={0.3} />
            </mesh>
            <mesh position={[0.085, 0.2, 0]}>
              <boxGeometry args={[0.02, 0.4, 0.02]} />
              <Mat c={i % 2 ? hue : '#fff6e5'} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/* ───────── CardVerse: a casino card table with a house of cards ───────── */

function Cards({ hue }: { hue: string }) {
  const big = useRef<THREE.Group>(null)
  const tower = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (big.current) {
      big.current.rotation.y = t * 0.9
      big.current.position.y = 4.1 + Math.sin(t * 1.5) * 0.2
    }
    if (tower.current) tower.current.rotation.z = Math.sin(t * 1.2) * 0.015
  })
  const cards = useMemo(() => {
    const out: { p: [number, number, number]; r: number }[] = []
    for (let l = 0; l < 3; l++) {
      const count = 3 - l
      for (let k = 0; k < count; k++) {
        const x = (k - (count - 1) / 2) * 0.56
        const y = 0.34 + l * 0.66
        out.push({ p: [x - 0.12, y, 0], r: 0.36 })
        out.push({ p: [x + 0.12, y, 0], r: -0.36 })
        if (k < count - 1) out.push({ p: [x + 0.28, y + 0.33, 0], r: Math.PI / 2 })
      }
    }
    return out
  }, [])
  const chips = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    const stacks: [number, number, number, string][] = [
      [-1.0, 0.35, 7, hue],
      [-0.82, 0.62, 5, '#e2485a'],
      [0.95, 0.45, 6, '#1f2937'],
      [1.05, 0.15, 4, hue],
    ]
    for (const [x, z, n, col] of stacks)
      for (let i = 0; i < n; i++) {
        const c = new THREE.CylinderGeometry(0.11, 0.11, 0.035, 20)
        c.translate(x + (i % 2) * 0.006, 0.02 + i * 0.037, z)
        parts.push(paint(c, col))
        const e = new THREE.CylinderGeometry(0.112, 0.112, 0.012, 20)
        e.translate(x + (i % 2) * 0.006, 0.02 + i * 0.037, z)
        parts.push(paint(e, '#ffffff'))
      }
    return merge(parts)
  }, [hue])
  return (
    <group>
      <Plinth r={1.75} hue={hue} />
      {/* pedestal: turned wood with a brass collar */}
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.42, 0.9, 32]} />
        <Mat {...WOOD} />
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 0.08, 32]} />
        <Mat {...BRASS} />
      </mesh>
      {/* felt top with a padded leather rail */}
      <mesh position={[0, 1.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.45, 1.45, 0.1, 64]} />
        <Mat c="#1d6b45" r={1} />
      </mesh>
      <mesh position={[0, 1.14, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[1.45, 0.11, 16, 64]} />
        <Mat c="#3b1f14" r={0.35} />
      </mesh>
      <mesh position={[0, 1.135, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.95, 0.98, 64]} />
        <Mat c="#e8d9a8" r={0.8} />
      </mesh>
      <mesh geometry={chips} position={[0, 1.13, 0]} castShadow>
        <meshStandardMaterial vertexColors roughness={0.35} />
      </mesh>
      {/* a fanned hand */}
      {[-0.5, -0.25, 0, 0.25, 0.5].map((a, i) => (
        <mesh key={a} position={[Math.sin(a) * 0.25, 1.14 + i * 0.004, 0.85 - Math.cos(a) * 0.1]} rotation={[-Math.PI / 2, 0, a]}>
          <boxGeometry args={[0.3, 0.42, 0.006]} />
          <Mat c={i === 4 ? hue : '#fbfbf8'} r={0.3} />
        </mesh>
      ))}
      {/* house of cards */}
      <group ref={tower} position={[0, 1.13, -0.15]}>
        {cards.map((c, i) => (
          <mesh key={i} position={c.p} rotation={[0, 0, c.r]} castShadow>
            <boxGeometry args={[0.015, 0.68, 0.46]} />
            <Mat c={i % 2 ? '#fbfbf8' : hue} r={0.3} />
          </mesh>
        ))}
      </group>
      {/* the giant card floating above */}
      <group ref={big} position={[0, 4.1, 0]}>
        <RoundedBox args={[1.2, 1.7, 0.05]} radius={0.06} smoothness={3} castShadow>
          <Mat c="#fbfbf8" r={0.25} />
        </RoundedBox>
        <mesh position={[0, 0, 0.03]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.45, 0.45, 0.01]} />
          <Glow c={hue} i={1.6} />
        </mesh>
        <RoundedBox args={[1.04, 1.54, 0.01]} radius={0.05} smoothness={2} position={[0, 0, -0.03]}>
          <Mat c={hue} r={0.4} />
        </RoundedBox>
        <mesh position={[0, 0, -0.04]}>
          <boxGeometry args={[0.8, 1.3, 0.005]} />
          <Mat {...GOLD} />
        </mesh>
      </group>
    </group>
  )
}

/* ───────── Stadium: tiered bowl, canopy, striped pitch, floodlights ───────── */

function Arena({ hue }: { hue: string }) {
  const lights = useRef<THREE.Group>(null)
  const bowl = useMemo(() => {
    const pts = [new THREE.Vector2(1.02, 0), new THREE.Vector2(1.02, 0.14)]
    for (let k = 0; k < 6; k++) {
      const y = 0.14 + (k + 1) * 0.15
      pts.push(new THREE.Vector2(1.02 + k * 0.17, y), new THREE.Vector2(1.02 + (k + 1) * 0.17, y))
    }
    pts.push(new THREE.Vector2(2.1, 1.04), new THREE.Vector2(2.1, 0))
    const g = new THREE.LatheGeometry(pts, 64).toNonIndexed()
    const pos = g.attributes.position
    const col = new Float32Array(pos.count * 3)
    const concrete = new THREE.Color('#e6e0d2')
    const a = new THREE.Color(hue)
    const b = new THREE.Color(hue).lerp(new THREE.Color('#ffffff'), 0.45)
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i += 3) {
      // colour per triangle from its centre, so seat rows stay crisp
      let rx = 0
      let ry = 0
      for (let k = 0; k < 3; k++) {
        rx += Math.hypot(pos.getX(i + k), pos.getZ(i + k)) / 3
        ry += pos.getY(i + k) / 3
      }
      if (rx < 1.04 || rx > 2.06 || ry < 0.15) c.copy(concrete)
      else c.copy(Math.floor((rx - 1.02) / 0.17) % 2 ? a : b)
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    return g
  }, [hue])
  const canopy = useMemo(
    () => new THREE.LatheGeometry([new THREE.Vector2(1.75, 1.6), new THREE.Vector2(2.3, 1.42), new THREE.Vector2(2.3, 1.37), new THREE.Vector2(1.75, 1.55)], 64),
    [],
  )
  useFrame(({ clock }) => {
    lights.current?.children.forEach((c, i) => {
      const m = (c.children[2] as THREE.Mesh).material as THREE.MeshStandardMaterial
      m.emissiveIntensity = 2.6 + Math.sin(clock.elapsedTime * 3 + i) * 0.4
    })
  })
  return (
    <group scale={[1, 1, 0.82]}>
      <mesh geometry={bowl} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={canopy} castShadow>
        <meshStandardMaterial color="#fdfdfb" roughness={0.3} metalness={0.25} side={THREE.DoubleSide} />
      </mesh>
      {Array.from({ length: 16 }).map((_, i) => {
        const a = (i / 16) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 2.22, 0.72, Math.sin(a) * 2.22]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 1.44, 8]} />
            <Mat {...CHROME} />
          </mesh>
        )
      })}
      <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.03, 48]} />
        <Mat c="#ffffff" r={0.9} map={pitchTex()} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.62, 0.09, 0]}>
          <mesh position={[0, 0.09, 0.12]}>
            <boxGeometry args={[0.015, 0.18, 0.015]} />
            <Mat c="#ffffff" />
          </mesh>
          <mesh position={[0, 0.09, -0.12]}>
            <boxGeometry args={[0.015, 0.18, 0.015]} />
            <Mat c="#ffffff" />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <boxGeometry args={[0.015, 0.015, 0.26]} />
            <Mat c="#ffffff" />
          </mesh>
        </group>
      ))}
      {/* big screen at the back */}
      <group position={[0, 1.55, -2.0]}>
        <RoundedBox args={[1.2, 0.5, 0.08]} radius={0.03} smoothness={2}>
          <Mat c="#1b2333" r={0.4} m={0.3} />
        </RoundedBox>
        <mesh position={[0, 0, 0.045]}>
          <boxGeometry args={[1.1, 0.42, 0.01]} />
          <Glow c={hue} i={1.2} />
        </mesh>
      </group>
      {/* floodlight masts */}
      <group ref={lights}>
        {[45, 135, 225, 315].map((a) => {
          const r = (a * Math.PI) / 180
          return (
            <group key={a} position={[Math.cos(r) * 2.45, 0, Math.sin(r) * 2.45]} rotation={[0, -r + Math.PI / 2, 0]}>
              <mesh position={[0, 1.6, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.08, 3.2, 10]} />
                <Mat c="#9aa7b5" r={0.3} m={0.8} />
              </mesh>
              <mesh position={[0, 3.25, -0.05]} rotation={[0.35, 0, 0]}>
                <boxGeometry args={[0.6, 0.38, 0.06]} />
                <Mat c="#2b3442" r={0.4} m={0.6} />
              </mesh>
              <mesh position={[0, 3.25, -0.09]} rotation={[0.35, 0, 0]}>
                <boxGeometry args={[0.52, 0.3, 0.02]} />
                <meshStandardMaterial color="#ffffff" emissive="#fff7d6" emissiveIntensity={2.6} toneMapped={false} />
              </mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}

/* ───────── Pizza: a brick trattoria oven with a terrace ───────── */

function stripedCone(a: string, b: string, n = 10) {
  const g = new THREE.ConeGeometry(0.75, 0.32, n, 1, true).toNonIndexed()
  const pos = g.attributes.position
  const col = new Float32Array(pos.count * 3)
  const ca = new THREE.Color(a)
  const cb = new THREE.Color(b)
  for (let i = 0; i < pos.count; i += 3) {
    let sx = 0
    let sz = 0
    for (let k = 0; k < 3; k++) {
      sx += pos.getX(i + k)
      sz += pos.getZ(i + k)
    }
    const seg = Math.floor(((Math.atan2(sz, sx) + Math.PI) / (Math.PI * 2)) * n)
    const c = seg % 2 ? ca : cb
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

function Oven({ hue }: { hue: string }) {
  const smoke = useRef<THREE.Group>(null)
  const fire = useRef<THREE.MeshStandardMaterial>(null)
  const pizza = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    smoke.current?.children.forEach((c, i) => {
      const p = (t * 0.3 + i / 4) % 1
      c.position.set(Math.sin(p * 6 + i) * 0.15, p * 2.0, 0)
      c.scale.setScalar(0.14 + p * 0.4)
      ;((c as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = (1 - p) * 0.6
    })
    if (fire.current) fire.current.emissiveIntensity = 2.2 + Math.sin(t * 9) * 0.5 + Math.sin(t * 13) * 0.3
    if (pizza.current) pizza.current.rotation.y = Math.sin(t * 0.8) * 0.6
  })
  const brick = brickTex()
  const umbrella = useMemo(() => stripedCone(hue, '#fff6e5'), [hue])
  const logs = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 3 - row; k++) {
        const l = new THREE.CylinderGeometry(0.08, 0.08, 0.55, 8)
        l.rotateX(Math.PI / 2)
        l.translate((k - (2 - row) / 2) * 0.17, 0.08 + row * 0.15, 0)
        parts.push(paint(l, row % 2 ? '#8a5a35' : '#7a4a2a'))
      }
    return merge(parts)
  }, [])
  return (
    <group>
      <Plinth r={1.75} hue={hue} c="#e9dcc4" />
      {/* brick base and stone slab */}
      <RoundedBox args={[1.9, 0.75, 1.7]} radius={0.06} smoothness={3} position={[0, 0.53, -0.2]} castShadow receiveShadow>
        <Mat c="#ffffff" r={0.9} map={brick} />
      </RoundedBox>
      <RoundedBox args={[2.05, 0.1, 1.85]} radius={0.04} smoothness={2} position={[0, 0.95, -0.2]} castShadow>
        <Mat c="#ece3d3" r={0.5} />
      </RoundedBox>
      {/* plastered dome */}
      <mesh position={[0, 1.0, -0.25]} castShadow>
        <sphereGeometry args={[0.85, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Mat c="#d98a5f" r={0.85} />
      </mesh>
      {/* brick arch around the mouth, fire inside */}
      <mesh position={[0, 1.0, 0.52]} castShadow>
        <torusGeometry args={[0.34, 0.07, 10, 24, Math.PI]} />
        <Mat c="#a8492e" r={0.85} />
      </mesh>
      <mesh position={[0, 1.0, 0.5]}>
        <circleGeometry args={[0.3, 24, 0, Math.PI]} />
        <meshStandardMaterial ref={fire} color="#ff9a3c" emissive="#ff6a1a" emissiveIntensity={2.4} toneMapped={false} />
      </mesh>
      {/* copper-capped chimney */}
      <mesh position={[0.35, 1.95, -0.45]} castShadow>
        <cylinderGeometry args={[0.13, 0.15, 0.9, 16]} />
        <Mat c="#ffffff" r={0.9} map={brick} />
      </mesh>
      <mesh position={[0.35, 2.45, -0.45]}>
        <coneGeometry args={[0.24, 0.16, 16]} />
        <Mat c="#b87333" r={0.3} m={0.9} />
      </mesh>
      <group ref={smoke} position={[0.35, 2.55, -0.45]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i}>
            <icosahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color="#ece8e4" transparent opacity={0.5} depthWrite={false} roughness={1} />
          </mesh>
        ))}
      </group>
      {/* firewood stack */}
      <mesh geometry={logs} position={[1.15, 0.16, -0.3]} castShadow>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
      {/* terrace table under a striped umbrella */}
      <group position={[-1.05, 0.16, 0.75]}>
        <mesh position={[0, 0.32, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.05, 0.64, 10]} />
          <Mat c="#2b2b2e" r={0.4} m={0.7} />
        </mesh>
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.04, 28]} />
          <Mat c="#f4efe6" r={0.3} />
        </mesh>
        <mesh position={[0, 1.0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.8, 8]} />
          <Mat c="#d9d4c8" />
        </mesh>
        <mesh geometry={umbrella} position={[0, 1.42, 0]} castShadow>
          <meshStandardMaterial vertexColors roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* the spinning pizza sign */}
      <mesh position={[-1.25, 1.5, -0.7]} castShadow>
        <cylinderGeometry args={[0.04, 0.05, 3.0, 10]} />
        <Mat c="#2b2b2e" r={0.4} m={0.7} />
      </mesh>
      <group ref={pizza} position={[-1.25, 3.05, -0.7]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.7, 0.7, 0.12, 40]} />
          <Mat c="#e2a44f" r={0.8} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.065]}>
          <cylinderGeometry args={[0.6, 0.6, 0.02, 40]} />
          <Mat c="#d6402b" r={0.6} />
        </mesh>
        {[[0.3, 0.2], [-0.25, 0.28], [0.05, -0.3], [-0.3, -0.15], [0.28, -0.22], [0, 0.05]].map(([x, y], i) => (
          <mesh key={i} position={[x, y, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.085, 0.085, 0.02, 16]} />
            <Mat c={i % 2 ? '#fff2cc' : '#9c2b22'} r={0.6} />
          </mesh>
        ))}
        {[[0.15, 0.38], [-0.4, 0.02], [0.4, -0.05]].map(([x, y], i) => (
          <mesh key={`b${i}`} position={[x, y, 0.08]} scale={[1, 0.5, 1]} rotation={[Math.PI / 2, 0, 0]}>
            <sphereGeometry args={[0.06, 8, 6]} />
            <Mat c="#2f8f3a" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ───────── Wedding: a floral arch, an aisle, chairs and golden rings ───────── */

function Chair({ x, z, hue }: { x: number; z: number; hue: string }) {
  return (
    <group position={[x, 0.16, z]} rotation={[0, Math.PI, 0]}>
      <RoundedBox args={[0.32, 0.04, 0.3]} radius={0.015} smoothness={2} position={[0, 0.3, 0]} castShadow>
        <Mat {...PAINT} />
      </RoundedBox>
      <RoundedBox args={[0.32, 0.36, 0.04]} radius={0.015} smoothness={2} position={[0, 0.5, -0.14]} castShadow>
        <Mat {...PAINT} />
      </RoundedBox>
      {[-0.13, 0.13].map((lx) =>
        [-0.12, 0.12].map((lz) => (
          <mesh key={`${lx}${lz}`} position={[lx, 0.15, lz]}>
            <cylinderGeometry args={[0.015, 0.015, 0.3, 6]} />
            <Mat {...GOLD} />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.5, -0.115]}>
        <boxGeometry args={[0.08, 0.3, 0.01]} />
        <Mat c={hue} r={0.4} />
      </mesh>
    </group>
  )
}

function Arch({ hue }: { hue: string }) {
  const bulbs = useRef<THREE.Group>(null)
  const rings = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    bulbs.current?.children.forEach((c, i) => {
      ;((c as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6 + Math.sin(t * 2.5 + i * 0.7) * 1
    })
    if (rings.current) {
      rings.current.rotation.y = t * 0.7
      rings.current.position.y = 3.35 + Math.sin(t * 1.3) * 0.12
    }
  })
  const garland = useMemo(() => {
    const r = rng(17)
    const parts: THREE.BufferGeometry[] = []
    const add = (x: number, y: number, z: number) => {
      const s = 0.07 + r() * 0.07
      const g = new THREE.IcosahedronGeometry(s, 1)
      g.translate(x, y, z)
      const pick = r()
      parts.push(paint(g, pick < 0.3 ? '#ffffff' : pick < 0.6 ? '#ffc2d6' : pick < 0.8 ? hue : '#4f9a4a'))
    }
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI
      add(Math.cos(a) * 1.1 + (r() - 0.5) * 0.12, 2.0 + Math.sin(a) * 1.1 + (r() - 0.5) * 0.12, 0.08 + (r() - 0.5) * 0.15)
    }
    for (const sx of [-1, 1]) for (let i = 0; i < 16; i++) add(sx * 1.1 + (r() - 0.5) * 0.2, 0.25 + r() * 1.7, 0.1 + (r() - 0.5) * 0.2)
    return merge(parts)
  }, [hue])
  const n = 15
  return (
    <group>
      <Plinth r={1.75} hue={hue} c="#f7f2ea" />
      {/* aisle runner toward the pad */}
      <mesh position={[0, 0.17, 0.55]} receiveShadow>
        <boxGeometry args={[0.55, 0.012, 2.3]} />
        <Mat c={hue} r={1} />
      </mesh>
      {/* painted pillars and arch */}
      {[-1.1, 1.1].map((x) => (
        <group key={x} position={[x, 0.16, -0.4]}>
          <mesh position={[0, 0.06, 0]} castShadow>
            <boxGeometry args={[0.32, 0.12, 0.32]} />
            <Mat {...PAINT} />
          </mesh>
          <mesh position={[0, 0.92, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.11, 1.7, 20]} />
            <Mat {...PAINT} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.95, -0.4]} castShadow>
        <torusGeometry args={[1.1, 0.09, 14, 48, Math.PI]} />
        <Mat {...PAINT} />
      </mesh>
      <mesh geometry={garland} position={[0, -0.05, -0.4]} castShadow>
        <meshStandardMaterial vertexColors roughness={0.7} />
      </mesh>
      <group ref={bulbs} position={[0, 0, -0.2]}>
        {Array.from({ length: n }).map((_, i) => {
          const a = (i / (n - 1)) * Math.PI
          return (
            <mesh key={i} position={[Math.cos(a) * 1.0, 1.85 + Math.sin(a) * 0.95, 0]}>
              <sphereGeometry args={[0.045, 10, 8]} />
              <meshStandardMaterial color="#fff7d6" emissive="#ffd98a" emissiveIntensity={2} toneMapped={false} />
            </mesh>
          )
        })}
      </group>
      {/* chairs either side of the aisle */}
      {[-1.05, -0.65, 0.65, 1.05].map((x) => [0.35, 0.85].map((z) => <Chair key={`${x}${z}`} x={x} z={z} hue={hue} />))}
      {/* interlocked golden rings */}
      <group ref={rings} position={[0, 3.35, -0.4]}>
        <mesh rotation={[0, 0, 0.5]} position={[-0.17, 0, 0]} castShadow>
          <torusGeometry args={[0.28, 0.055, 20, 48]} />
          <Mat {...GOLD} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0.4, 0]} position={[0.17, 0, 0]} castShadow>
          <torusGeometry args={[0.28, 0.055, 20, 48]} />
          <Mat {...GOLD} />
        </mesh>
        <mesh position={[-0.17, 0.3, 0]}>
          <octahedronGeometry args={[0.07, 0]} />
          <meshStandardMaterial color="#ffffff" roughness={0.02} metalness={0.3} emissive="#cfefff" emissiveIntensity={0.6} />
        </mesh>
      </group>
    </group>
  )
}

/* ───────── Digital Menu: a thatched beach bar ───────── */

function Bar({ hue }: { hue: string }) {
  const sign = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (sign.current) sign.current.position.y = 3.35 + Math.sin(clock.elapsedTime * 1.4) * 0.06
  })
  const bamboo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const [x, z] of [
      [-0.95, -0.75],
      [0.95, -0.75],
      [-0.95, 0.55],
      [0.95, 0.55],
    ])
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.CylinderGeometry(0.065, 0.07, 0.44, 10)
        seg.translate(x, 0.38 + s * 0.45, z)
        parts.push(paint(seg, s % 2 ? '#c9a25e' : '#bf9550'))
        const node = new THREE.TorusGeometry(0.07, 0.015, 6, 12)
        node.rotateX(Math.PI / 2)
        node.translate(x, 0.6 + s * 0.45, z)
        parts.push(paint(node, '#9c7a3e'))
      }
    return merge(parts)
  }, [])
  const bottles = useMemo(() => {
    const cols = [hue, '#2f8f3a', '#c9822a', '#e2485a', '#7ee0d6', hue, '#f2d49b']
    return cols.map((c, i) => ({ c, x: -0.7 + i * 0.23, h: 0.28 + (i % 3) * 0.06 }))
  }, [hue])
  const thatch = thatchTex()
  const plank = plankTex()
  return (
    <group>
      <Plinth r={1.75} hue={hue} c="#ead7aa" />
      <mesh geometry={bamboo} castShadow>
        <meshStandardMaterial vertexColors roughness={0.5} />
      </mesh>
      {/* layered thatch roof */}
      <mesh position={[0, 2.55, -0.1]} castShadow>
        <coneGeometry args={[1.75, 0.6, 12, 1, true]} />
        <Mat c="#ffffff" r={1} map={thatch} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 2.95, -0.1]} castShadow>
        <coneGeometry args={[1.15, 0.55, 12, 1, true]} />
        <Mat c="#f0e2c4" r={1} map={thatch} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 3.25, -0.1]}>
        <coneGeometry args={[0.5, 0.35, 12]} />
        <Mat c="#d8c49a" r={1} map={thatch} />
      </mesh>
      {/* plank counter with a polished top */}
      <RoundedBox args={[1.9, 0.85, 0.45]} radius={0.04} smoothness={2} position={[0, 0.6, 0.45]} castShadow receiveShadow>
        <Mat c="#ffffff" r={0.6} map={plank} />
      </RoundedBox>
      <RoundedBox args={[2.05, 0.07, 0.6]} radius={0.03} smoothness={2} position={[0, 1.06, 0.45]} castShadow>
        <Mat c="#c8955a" r={0.25} />
      </RoundedBox>
      <mesh position={[0, 0.75, 0.68]}>
        <boxGeometry args={[1.9, 0.08, 0.01]} />
        <Mat c={hue} r={0.4} />
      </mesh>
      {/* back shelf with glass bottles */}
      <RoundedBox args={[1.8, 0.06, 0.3]} radius={0.02} smoothness={2} position={[0, 1.2, -0.6]} castShadow>
        <Mat {...WOOD} />
      </RoundedBox>
      {bottles.map((b, i) => (
        <group key={i} position={[b.x, 1.23, -0.6]}>
          <mesh position={[0, b.h / 2, 0]}>
            <cylinderGeometry args={[0.055, 0.06, b.h, 14]} />
            <meshStandardMaterial color={b.c} roughness={0.08} metalness={0.1} transparent opacity={0.78} />
          </mesh>
          <mesh position={[0, b.h + 0.06, 0]}>
            <cylinderGeometry args={[0.018, 0.04, 0.12, 10]} />
            <meshStandardMaterial color={b.c} roughness={0.08} transparent opacity={0.78} />
          </mesh>
        </group>
      ))}
      {/* a glowing menu board */}
      <RoundedBox args={[0.7, 0.45, 0.04]} radius={0.03} smoothness={2} position={[0, 1.75, -0.7]}>
        <Mat c="#1b1f2a" r={0.5} />
      </RoundedBox>
      {[0.1, 0, -0.1].map((y, i) => (
        <mesh key={y} position={[-0.05 + i * 0.03, 1.75 + y, -0.675]}>
          <boxGeometry args={[0.45 - i * 0.08, 0.03, 0.005]} />
          <Glow c={i ? '#fff6e5' : hue} i={1.4} />
        </mesh>
      ))}
      {/* stools */}
      {[-0.6, 0, 0.6].map((x) => (
        <group key={x} position={[x, 0.16, 1.05]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.06, 0.6, 10]} />
            <Mat {...CHROME} />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <cylinderGeometry args={[0.17, 0.15, 0.07, 20]} />
            <Mat c={hue} r={0.5} />
          </mesh>
        </group>
      ))}
      {/* neon cocktail on the roof */}
      <group ref={sign} position={[0, 3.35, -0.1]}>
        <mesh position={[0, 0.5, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.32, 0.42, 24, 1, true]} />
          <meshStandardMaterial color={hue} emissive={hue} emissiveIntensity={1.8} toneMapped={false} transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.35, 8]} />
          <Glow c={hue} />
        </mesh>
        <mesh position={[0.2, 0.75, 0.05]}>
          <sphereGeometry args={[0.06, 12, 10]} />
          <Glow c="#a3e635" />
        </mesh>
      </group>
    </group>
  )
}

/* ───────── Portfolio: the studio cottage where it began ───────── */

function House({ hue }: { hue: string }) {
  const sign = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (sign.current) sign.current.position.y = 3.6 + Math.sin(clock.elapsedTime * 1.2) * 0.1
  })
  const roofDark = useMemo(() => new THREE.Color(hue).lerp(new THREE.Color('#1b2333'), 0.45).getStyle(), [hue])
  const roof = useMemo(() => {
    // two pitched planes of overlapping tile rows
    const parts: THREE.BufferGeometry[] = []
    const pitch = 0.6
    for (const side of [-1, 1])
      for (let row = 0; row < 6; row++) {
        const b = new THREE.BoxGeometry(2.25, 0.05, 0.24)
        b.rotateX(side * pitch)
        const d = 0.12 + row * 0.19
        b.translate(0, 2.55 - d * Math.sin(pitch), side * d * Math.cos(pitch))
        parts.push(paint(b, row % 2 ? '#ffffff' : '#e4e4ee'))
      }
    return merge(parts)
  }, [])
  const brick = brickTex()
  return (
    <group>
      <Plinth r={1.7} hue={hue} />
      {/* plastered walls */}
      <RoundedBox args={[1.9, 1.35, 1.6]} radius={0.06} smoothness={3} position={[0, 0.84, 0]} castShadow receiveShadow>
        <Mat c="#fff3dd" r={0.9} />
      </RoundedBox>
      {/* gable ends */}
      {[-0.93, 0.93].map((x) => (
        <mesh key={x} position={[x, 1.52, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2]} scale={[1.05, 1, 0.75]} castShadow>
          <cylinderGeometry args={[0.95, 0.95, 0.04, 3, 1]} />
          <Mat c="#fff3dd" r={0.9} />
        </mesh>
      ))}
      {/* tiled roof */}
      <mesh geometry={roof} castShadow>
        <meshStandardMaterial vertexColors color={roofDark} roughness={0.55} />
      </mesh>
      <mesh position={[0, 2.57, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 2.3, 10]} />
        <Mat c={roofDark} r={0.5} />
      </mesh>
      {/* brick chimney */}
      <mesh position={[0.6, 2.45, -0.4]} castShadow>
        <boxGeometry args={[0.3, 0.8, 0.3]} />
        <Mat c="#ffffff" r={0.9} map={brick} />
      </mesh>
      {/* arched wooden door with brass knob */}
      <RoundedBox args={[0.46, 0.78, 0.05]} radius={0.04} smoothness={2} position={[0, 0.56, 0.81]}>
        <Mat {...DARKWOOD} />
      </RoundedBox>
      <mesh position={[0, 0.95, 0.81]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.23, 0.23, 0.05, 20, 1, false, -Math.PI / 2, Math.PI]} />
        <Mat {...DARKWOOD} />
      </mesh>
      <mesh position={[0.15, 0.56, 0.85]}>
        <sphereGeometry args={[0.03, 10, 8]} />
        <Mat {...BRASS} />
      </mesh>
      {/* windows: warm light behind glass, white frames, flower boxes */}
      {[-0.6, 0.6].map((x) => (
        <group key={x} position={[x, 0.95, 0.81]}>
          <mesh>
            <boxGeometry args={[0.4, 0.4, 0.02]} />
            <Glow c="#ffd98a" i={1.2} />
          </mesh>
          <mesh position={[0, 0, 0.015]}>
            <boxGeometry args={[0.42, 0.42, 0.005]} />
            <meshStandardMaterial color="#cfe8ff" transparent opacity={0.18} roughness={0.05} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.03, 0.42, 0.02]} />
            <Mat {...PAINT} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.42, 0.03, 0.02]} />
            <Mat {...PAINT} />
          </mesh>
          <mesh position={[0, -0.27, 0.06]} castShadow>
            <boxGeometry args={[0.46, 0.1, 0.12]} />
            <Mat {...WOOD} />
          </mesh>
          {[-0.15, 0, 0.15].map((fx, i) => (
            <mesh key={fx} position={[fx, -0.19, 0.06]}>
              <icosahedronGeometry args={[0.06, 1]} />
              <Mat c={i === 1 ? hue : '#ff9ec4'} r={0.6} />
            </mesh>
          ))}
        </group>
      ))}
      {/* mailbox with a raised flag */}
      <group position={[0.95, 0.16, 1.15]}>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.6, 8]} />
          <Mat {...WOOD} />
        </mesh>
        <RoundedBox args={[0.18, 0.16, 0.3]} radius={0.06} smoothness={3} position={[0, 0.66, 0]} castShadow>
          <Mat c={hue} r={0.35} m={0.3} />
        </RoundedBox>
        <mesh position={[0.1, 0.78, -0.05]}>
          <boxGeometry args={[0.02, 0.12, 0.08]} />
          <Mat c="#e2485a" />
        </mesh>
      </group>
      {/* </> sign floating above */}
      <group ref={sign} position={[0, 3.6, 0]}>
        {[
          [-0.42, 0.13, -0.6],
          [-0.42, -0.13, 0.6],
          [0.42, 0.13, 0.6],
          [0.42, -0.13, -0.6],
        ].map(([x, y, r], i) => (
          <mesh key={i} position={[x, y, 0]} rotation={[0, 0, r]}>
            <capsuleGeometry args={[0.04, 0.28, 4, 10]} />
            <Glow c={hue} />
          </mesh>
        ))}
        <mesh rotation={[0, 0, -0.35]}>
          <capsuleGeometry args={[0.04, 0.56, 4, 10]} />
          <Glow c={hue} />
        </mesh>
      </group>
    </group>
  )
}

/** Any new project: a polished obelisk with an orbiting ring. */
function Beacon({ hue }: { hue: string }) {
  const ring = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (ring.current) {
      ring.current.rotation.z = clock.elapsedTime
      ring.current.position.y = 1.6 + Math.sin(clock.elapsedTime * 1.5) * 0.4
    }
  })
  return (
    <group>
      <Plinth r={1.3} hue={hue} />
      <mesh position={[0, 1.55, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.45, 2.8, 4]} />
        <Mat c="#eef1f5" r={0.15} m={0.3} />
      </mesh>
      <mesh ref={ring} position={[0, 1.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.75, 0.05, 10, 40]} />
        <Glow c={hue} />
      </mesh>
    </group>
  )
}

export function LandmarkModel({ kind, hue }: { kind: LandmarkKind; hue: string }) {
  switch (kind) {
    case 'radio':
      return <Radio hue={hue} />
    case 'cards':
      return <Cards hue={hue} />
    case 'arena':
      return <Arena hue={hue} />
    case 'oven':
      return <Oven hue={hue} />
    case 'arch':
      return <Arch hue={hue} />
    case 'bar':
      return <Bar hue={hue} />
    case 'house':
      return <House hue={hue} />
    default:
      return <Beacon hue={hue} />
  }
}
