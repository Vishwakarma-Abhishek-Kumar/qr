import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Project } from '../../data/projects'
import { LandmarkModel } from './Landmarks'
import { Rover } from './Rover'
import { DISTRICT, R, START, WATER, buildLandmarks, buildPaths, dirFromLatLon, distToPaths, makeHeight, rng, stepToward, tangentToward, type Arc, type DriveInput, type Flat, type Landmark } from './terrain'
import { Plazas, Roads, SceneryMeshes, Water, buildScenery, orient, randomDir, type Obstacle } from './scenery'

/* ───────────────────────── helpers ───────────────────────── */

/* ───────────────────────── planet ───────────────────────── */

function usePlanetGeometry(height: (d: THREE.Vector3) => number, paths: Arc[]) {
  return useMemo(() => {
    const g = new THREE.IcosahedronGeometry(R, 28)
    const pos = g.attributes.position as THREE.BufferAttribute
    const col = new Float32Array(pos.count * 3)
    const v = new THREE.Vector3()
    // tropical lagoon: lime grass, deeper green on hills, warm rock up high, sand at the shore, turquoise shallows
    const grassA = new THREE.Color('#86cf5f')
    const grassB = new THREE.Color('#9fdc70')
    const moss = new THREE.Color('#5fae4f')
    const rock = new THREE.Color('#c2ad8a')
    const sand = new THREE.Color('#f2d49b')
    const shallow = new THREE.Color('#6fdccb')
    const deep = new THREE.Color('#1f8f9e')
    const verge = new THREE.Color('#cdbb7e')
    const c = new THREE.Color()
    // colour per triangle (non-indexed), so facets read as low-poly
    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3
      const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3
      const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3
      v.set(cx, cy, cz).normalize()
      const h = height(v)
      const n = Math.sin(v.x * 23.1 + v.z * 17.3) * Math.sin(v.y * 19.7 + v.x * 7.3)
      c.copy(grassA).lerp(grassB, 0.5 + n * 0.5)
      if (h > 0.35) c.lerp(moss, Math.min(1, (h - 0.35) * 2))
      if (h > 0.95) c.lerp(rock, Math.min(1, (h - 0.95) * 2.5))
      if (h < WATER + 0.32) c.lerp(sand, Math.min(1, (WATER + 0.32 - h) * 6))
      if (h < WATER - 0.02) c.copy(shallow).lerp(deep, Math.min(1, (WATER - h) * 1.1))
      else if (distToPaths(v, paths) < 0.045) c.lerp(verge, 0.55)
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3)
    }
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize()
      v.multiplyScalar(R + height(v))
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    return g
  }, [height, paths])
}

const atmoVert = /* glsl */ `
  varying vec3 vN; varying vec3 vV;
  void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }
`
const atmoFrag = /* glsl */ `
  varying vec3 vN; varying vec3 vV; uniform float uAlpha;
  void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); vec3 c = mix(vec3(0.62,0.95,1.0), vec3(0.35,0.72,1.0), f); gl_FragColor = vec4(c, f*0.85*uAlpha); }
`

/** Rim glow seen from orbit; fades away once you are down on the surface. */
function Atmosphere({ exploring }: { exploring: React.RefObject<boolean> }) {
  const uniforms = useMemo(() => ({ uAlpha: { value: 1 } }), [])
  const mesh = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => {
    const m = mesh.current
    if (!m) return
    const u = (m.material as THREE.ShaderMaterial).uniforms.uAlpha
    u.value = THREE.MathUtils.damp(u.value, exploring.current ? 0 : 1, 2.5, dt)
    m.visible = u.value > 0.01
  })
  return (
    <mesh ref={mesh} scale={1.13}>
      <sphereGeometry args={[R, 48, 48]} />
      <shaderMaterial vertexShader={atmoVert} fragmentShader={atmoFrag} uniforms={uniforms} transparent side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  )
}

function Space() {
  const stars = useMemo(() => {
    const r = rng(99)
    const n = 2500
    const p = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const d = randomDir(r).multiplyScalar(300 + r() * 100)
      p.set([d.x, d.y, d.z], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    return g
  }, [])
  const giant = useRef<THREE.Group>(null)
  const giantGeo = useMemo(() => {
    const g = new THREE.SphereGeometry(22, 40, 40)
    const pos = g.attributes.position
    const col = new Float32Array(pos.count * 3)
    const a = new THREE.Color('#ffb3c7')
    const b = new THREE.Color('#f2a65a')
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 22
      const x = pos.getX(i) / 22
      c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(y * 14 + Math.sin(y * 5) * 2))
      c.multiplyScalar(0.55 + 0.45 * Math.max(0, 0.3 + x * 0.7)) // fake light from one side
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [])
  useFrame((_, dt) => {
    if (giant.current) giant.current.rotation.y += dt * 0.02
  })
  return (
    <>
      <points geometry={stars}>
        <pointsMaterial size={1.4} sizeAttenuation={false} color="#ffffff" transparent opacity={0.7} depthWrite={false} />
      </points>
      {/* a ringed gas giant far out in space */}
      <group ref={giant} position={[-200, 140, -260]}>
        <mesh geometry={giantGeo}>
          <meshBasicMaterial vertexColors fog={false} />
        </mesh>
        <mesh rotation={[1.2, 0.3, 0]}>
          <ringGeometry args={[30, 44, 64]} />
          <meshBasicMaterial color="#ffd9a8" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} fog={false} />
        </mesh>
      </group>
      <mesh position={[220, -60, -160]}>
        <sphereGeometry args={[7, 32, 32]} />
        <meshLambertMaterial color="#f2d49b" emissive="#2a2010" fog={false} />
      </mesh>
    </>
  )
}


/* ───────────────────────── pushable props ───────────────────────── */

type PropKind = 'crate' | 'cone' | 'pin' | 'ball'
interface Prop {
  kind: PropKind
  dir: THREE.Vector3
  ref: THREE.Vector3
  vel: THREE.Vector3
  r: number
  q: THREE.Quaternion
  fallen: number // 0..1 for pins
  fallAxis: THREE.Vector3
  obj: THREE.Group | null
}

function makeProps(landmarks: Landmark[]): Prop[] {
  const props: Prop[] = []
  const add = (kind: PropKind, dir: THREE.Vector3, r: number) =>
    props.push({ kind, dir: dir.clone().normalize(), ref: tangentToward(dir, new THREE.Vector3(0, 1, 0.01)), vel: new THREE.Vector3(), r, q: new THREE.Quaternion(), fallen: 0, fallAxis: new THREE.Vector3(1, 0, 0), obj: null })
  // bowling pins between the start and the first landmark
  const first = landmarks[0]?.dir ?? dirFromLatLon(0, 0)
  const base = stepToward(START, first, 0.3)
  const fwd = tangentToward(base, first)
  const right = new THREE.Vector3().crossVectors(fwd, base).normalize()
  for (let row = 0; row < 4; row++)
    for (let k = 0; k <= row; k++) {
      const off = fwd.clone().multiplyScalar(row * 0.026).add(right.clone().multiplyScalar((k - row / 2) * 0.03))
      add('pin', base.clone().add(off), 0.009)
    }
  // a ball near the stadium, crates and cones near other landmarks
  landmarks.forEach((l, i) => {
    const side = new THREE.Vector3().crossVectors(l.facing, l.dir).normalize()
    if (l.kind === 'arena') add('ball', l.pad.clone().add(side.clone().multiplyScalar(0.09)), 0.022)
    else if (i % 2 === 0) {
      add('crate', l.pad.clone().add(side.clone().multiplyScalar(0.1)), 0.019)
      add('crate', l.pad.clone().add(side.clone().multiplyScalar(0.13)).add(l.facing.clone().multiplyScalar(0.02)), 0.019)
    } else {
      for (let c = -1; c <= 1; c += 2) add('cone', l.pad.clone().add(side.clone().multiplyScalar(0.085 * c)), 0.012)
    }
  })
  return props
}

function PropMesh({ kind }: { kind: PropKind }) {
  if (kind === 'crate')
    return (
      <group position={[0, 0.34, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.68, 0.68, 0.68]} />
          <meshStandardMaterial color="#c99a62" flatShading />
        </mesh>
        <mesh>
          <boxGeometry args={[0.7, 0.12, 0.7]} />
          <meshStandardMaterial color="#8b5e34" flatShading />
        </mesh>
      </group>
    )
  if (kind === 'cone')
    return (
      <group>
        <mesh position={[0, 0.3, 0]} castShadow>
          <coneGeometry args={[0.22, 0.6, 10]} />
          <meshStandardMaterial color="#ff7a45" flatShading />
        </mesh>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.128, 0.155, 0.1, 10]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      </group>
    )
  if (kind === 'ball')
    return (
      <mesh position={[0, 0.44, 0]} castShadow>
        <icosahedronGeometry args={[0.44, 1]} />
        <meshStandardMaterial color="#fff6e5" flatShading emissive="#3cc6c4" emissiveIntensity={0.12} />
      </mesh>
    )
  return (
    <group>
      <mesh position={[0, 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.12, 0.7, 10]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[0, 0.52, 0]}>
        <cylinderGeometry args={[0.085, 0.085, 0.07, 10]} />
        <meshStandardMaterial color="#e2485a" />
      </mesh>
      <mesh position={[0, 0.74, 0]} castShadow>
        <sphereGeometry args={[0.1, 10, 8]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
    </group>
  )
}

/* ───────────────────────── landmarks + pads ───────────────────────── */

function LandmarkSite({ l, input, nearRef, labelRef }: { l: Landmark; input: DriveInput; nearRef: React.RefObject<number>; labelRef: (el: HTMLDivElement | null) => void }) {
  const group = useRef<THREE.Group>(null)
  const pad = useRef<THREE.Group>(null)
  const padMat = useRef<THREE.MeshBasicMaterial>(null)
  const beam = useRef<THREE.MeshBasicMaterial>(null)
  useEffect(() => {
    if (group.current) {
      group.current.position.copy(l.dir).multiplyScalar(R)
      orient(group.current, l.dir, l.facing)
    }
    if (pad.current) {
      pad.current.position.copy(l.pad).multiplyScalar(R + 0.07)
      orient(pad.current, l.pad, tangentToward(l.pad, l.dir))
    }
  }, [l])
  useFrame(({ clock }, dt) => {
    const near = nearRef.current === l.index
    const t = clock.elapsedTime
    if (padMat.current) padMat.current.opacity = THREE.MathUtils.damp(padMat.current.opacity, near ? 0.95 : 0.45 + Math.sin(t * 2 + l.index) * 0.15, 6, dt)
    if (beam.current) beam.current.opacity = THREE.MathUtils.damp(beam.current.opacity, near ? 0.05 : 0.1, 6, dt)
    if (pad.current) pad.current.children[0].rotation.z += dt * (near ? 2 : 0.4)
  })
  const go = (e: ThreeEvent<MouseEvent>) => {
    if (!input.enabled) return
    e.stopPropagation()
    input.target = l.pad.clone()
    input.targetLandmark = l.index
  }
  return (
    <>
      <group ref={group} onClick={go}>
        <LandmarkModel kind={l.kind} hue={l.project.hue} />
        <Html position={[0, l.kind === 'radio' ? 5.8 : 5.2, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={labelRef} className="whitespace-nowrap text-center transition-opacity duration-300" style={{ opacity: 0 }}>
            <p className="font-mono text-[9px] tracking-[0.25em] text-white/70">LAB-{String(l.index + 1).padStart(2, '0')}</p>
            <p className="rounded-full bg-black/45 px-2.5 py-0.5 font-display text-[13px] font-semibold text-white backdrop-blur-sm" style={{ boxShadow: `0 0 0 1px ${l.project.hue}55` }}>
              {l.project.name}
            </p>
          </div>
        </Html>
      </group>
      <group ref={pad}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.95, 1.2, 6]} />
          <meshBasicMaterial ref={padMat} color={l.project.hue} transparent opacity={0.5} toneMapped={false} depthWrite={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <circleGeometry args={[0.95, 6]} />
          <meshBasicMaterial color={l.project.hue} transparent opacity={0.12} toneMapped={false} depthWrite={false} />
        </mesh>
        <mesh position={[0, 1.6, 0]}>
          <cylinderGeometry args={[1.0, 1.1, 3.2, 6, 1, true]} />
          <meshBasicMaterial ref={beam} color={l.project.hue} transparent opacity={0.1} toneMapped={false} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      </group>
    </>
  )
}

/* ───────────────────────── the simulation ───────────────────────── */

const MAX = 8.5
const ROVER_R = 0.022
const TRAIL = 40

function Sim({
  input,
  landmarks,
  obstacles,
  height,
  exploring,
  onNear,
  onReady,
  labels,
}: {
  input: DriveInput
  landmarks: Landmark[]
  obstacles: Obstacle[]
  height: (d: THREE.Vector3) => number
  exploring: React.RefObject<boolean>
  onNear: (i: number) => void
  onReady: () => void
  labels: (HTMLDivElement | null)[]
}) {
  const { camera, size } = useThree()
  const rover = useRef<THREE.Group>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const trail = useRef<THREE.InstancedMesh>(null)
  const speedRef = useRef(0)
  const steerRef = useRef(0)
  const nearRef = useRef(-1)
  const props = useMemo(() => makeProps(landmarks), [landmarks])
  const st = useMemo(() => {
    const up = START.clone()
    const fwd = tangentToward(up, landmarks[0]?.dir ?? new THREE.Vector3(0, 0, 1))
    return {
      up,
      fwd,
      camPos: dirFromLatLon(30, -10).multiplyScalar(52),
      camUp: new THREE.Vector3(0, 1, 0),
      look: new THREE.Vector3(),
      shake: 0,
      exploredAt: -1,
      ready: false,
      trailI: 0,
      trailT: 0,
      trailLife: new Float32Array(TRAIL),
      trailPos: Array.from({ length: TRAIL }, () => new THREE.Vector3()),
    }
  }, [landmarks])

  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), o: new THREE.Object3D(), q: new THREE.Quaternion() }), [])

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30)
    const t = clock.elapsedTime
    const { up, fwd } = st

    /* ── input ── */
    let thr = 0
    let steer = 0
    if (input.goto >= 0 && landmarks[input.goto]) {
      input.target = landmarks[input.goto].pad.clone()
      input.targetLandmark = input.goto
      input.goto = -1
    }
    if (input.enabled) {
      const k = input.keys
      thr = (k.up ? 1 : 0) - (k.down ? 1 : 0)
      steer = (k.left ? 1 : 0) - (k.right ? 1 : 0)
      if (input.joy.active) {
        thr = -input.joy.y
        steer = -input.joy.x
      }
      const manual = thr !== 0 || steer !== 0
      if (manual) input.target = null
      if (!manual && input.target) {
        const want = tangentToward(up, input.target)
        // steer around trees, rocks and buildings in the way instead of pushing into them
        const toGo = up.angleTo(input.target)
        for (const o of obstacles) {
          const a = up.angleTo(o.dir)
          if (a > 0.16 || a > toGo) continue
          const to = tangentToward(up, o.dir)
          const ahead = to.dot(want)
          if (ahead < 0.1) continue
          const lateral = tmp.c.copy(to).addScaledVector(want, -ahead)
          if (lateral.lengthSq() < 1e-6) lateral.crossVectors(up, want)
          lateral.normalize()
          const w = THREE.MathUtils.clamp(1 - (a - o.r - ROVER_R) / 0.09, 0, 1) * 1.6 * ahead
          want.addScaledVector(lateral, -w)
        }
        want.addScaledVector(up, -want.dot(up)).normalize()
        const ang = fwd.angleTo(want)
        const sign = Math.sign(tmp.a.crossVectors(fwd, want).dot(up)) || 1
        steer = THREE.MathUtils.clamp(ang * 2.2, 0, 1) * sign
        const dist = up.angleTo(input.target)
        // speed control: slow for sharp turns and on approach, so it never orbits the target
        const vWant = MAX * THREE.MathUtils.clamp(dist / 0.35, 0.18, 1) * (ang > 0.5 ? THREE.MathUtils.clamp(1.4 - ang, 0.15, 1) : 1)
        thr = THREE.MathUtils.clamp((vWant - speedRef.current) / 2, -1, 1)
        if (dist < 0.025) {
          input.target = null
          thr = 0
          speedRef.current *= 0.3
        }
      }
    }
    const boost = input.keys.boost ? 1.5 : 1

    /* ── rover motion on the sphere ── */
    let speed = speedRef.current
    if (thr !== 0) speed += thr * 15 * boost * dt
    else speed *= Math.exp(-3 * dt)
    speed = THREE.MathUtils.clamp(speed, -4, MAX * boost)
    const turn = steer * 2.3 * dt * (0.45 + 0.55 * Math.min(1, Math.abs(speed) / 4)) * (speed < -0.2 ? -1 : 1)
    fwd.applyAxisAngle(up, turn)
    steerRef.current = THREE.MathUtils.damp(steerRef.current, steer, 8, dt)

    // parked on a pad with no input: turn to face the landmark so it fills the view
    if (nearRef.current >= 0 && thr === 0 && steer === 0 && Math.abs(speed) < 1.5) {
      const face = tangentToward(up, landmarks[nearRef.current].dir)
      const ang = fwd.angleTo(face)
      if (ang > 0.02) {
        const sign = Math.sign(tmp.a.crossVectors(fwd, face).dot(up)) || 1
        fwd.applyAxisAngle(up, sign * Math.min(ang, 2.2 * dt))
        steerRef.current = THREE.MathUtils.damp(steerRef.current, sign * 0.6, 8, dt)
      }
    }

    const th = (speed * dt) / R
    if (th !== 0) {
      const nu = up.clone().multiplyScalar(Math.cos(th)).addScaledVector(fwd, Math.sin(th))
      const nf = fwd.clone().multiplyScalar(Math.cos(th)).addScaledVector(up, -Math.sin(th))
      up.copy(nu.normalize())
      fwd.copy(nf.sub(up.clone().multiplyScalar(nf.dot(up))).normalize())
    }

    /* ── collisions with landmarks, trees, rocks ── */
    for (const o of obstacles) {
      const a = up.angleTo(o.dir)
      const min = o.r + ROVER_R
      if (a < min) {
        up.copy(stepToward(up, o.dir, -(min - a) - 0.001))
        fwd.sub(up.clone().multiplyScalar(fwd.dot(up))).normalize()
        // glancing hits slide you along the object; only near head-on hits slow you, and gently
        const headOn = Math.max(0, fwd.dot(tangentToward(up, o.dir)) * Math.sign(speed || 1))
        if (headOn > 0.75 && Math.abs(speed) > 5) st.shake = Math.min(0.18, Math.abs(speed) * 0.015)
        speed *= 1 - 0.55 * headOn
      }
    }
    speedRef.current = speed

    /* ── props: push, slide, topple ── */
    for (const p of props) {
      const a = up.angleTo(p.dir)
      const min = p.r + ROVER_R
      if (a < min) {
        const away = tangentToward(up, p.dir)
        const hit = Math.abs(speed) * 0.9 + 0.8
        p.vel.addScaledVector(away, hit)
        p.dir.copy(stepToward(p.dir, up, -(min - a)))
        if (p.kind === 'pin' && hit > 2 && p.fallen === 0) {
          p.fallen = 0.001
          p.fallAxis.crossVectors(up, away).normalize()
        }
        speed *= 0.92
      }
    }
    for (let i = 0; i < props.length; i++)
      for (let j = i + 1; j < props.length; j++) {
        const A = props[i]
        const B = props[j]
        const a = A.dir.angleTo(B.dir)
        const min = A.r + B.r
        if (a < min && a > 0) {
          const n = tangentToward(A.dir, B.dir)
          const rel = A.vel.clone().sub(B.vel).dot(n)
          if (rel > 0) {
            A.vel.addScaledVector(n, -rel * 0.7)
            B.vel.addScaledVector(tangentToward(B.dir, A.dir), -rel * 0.7)
          }
          B.dir.copy(stepToward(B.dir, A.dir, -(min - a) / 2))
          A.dir.copy(stepToward(A.dir, B.dir, -(min - a) / 2))
          for (const P of [A, B])
            if (P.kind === 'pin' && P.fallen === 0 && Math.abs(rel) > 1.2) {
              P.fallen = 0.001
              P.fallAxis.crossVectors(P.dir, n).normalize()
            }
        }
      }
    for (const p of props) {
      // keep velocity tangent, move, damp
      p.vel.sub(p.dir.clone().multiplyScalar(p.vel.dot(p.dir)))
      const v = p.vel.length()
      if (v > 0.001) {
        p.dir.addScaledVector(p.vel, dt / R).normalize()
        for (const o of obstacles) {
          const a = p.dir.angleTo(o.dir)
          if (a < o.r + p.r) {
            const n = tangentToward(p.dir, o.dir)
            const vn = p.vel.dot(n)
            if (vn > 0) p.vel.addScaledVector(n, -vn * 1.6)
            p.dir.copy(stepToward(p.dir, o.dir, -(o.r + p.r - a)))
          }
        }
        p.vel.multiplyScalar(Math.exp(-(p.kind === 'ball' ? 0.9 : 2.4) * dt))
        // tumble / roll / spin
        if (p.kind === 'ball') {
          const axis = tmp.a.crossVectors(p.dir, p.vel).normalize()
          p.q.premultiply(tmp.q.setFromAxisAngle(axis, (v * dt) / 0.44))
        } else if (p.kind !== 'pin' || p.fallen >= 1) {
          p.q.premultiply(tmp.q.setFromAxisAngle(p.dir, v * dt * 0.9))
        }
      }
      if (p.kind === 'pin' && p.fallen > 0 && p.fallen < 1) {
        const step = Math.min(1 - p.fallen, dt * 3.2)
        p.fallen += step
        p.q.premultiply(tmp.q.setFromAxisAngle(p.fallAxis, (step * Math.PI) / 2))
      }
      p.ref.sub(p.dir.clone().multiplyScalar(p.ref.dot(p.dir))).normalize()
      if (p.obj) {
        p.obj.position.copy(p.dir).multiplyScalar(R + height(p.dir))
        orient(p.obj, p.dir, p.ref)
        // world-space tumble applied on top of the surface frame
        p.obj.quaternion.premultiply(p.q)
        if (p.kind === 'pin' && p.fallen > 0) p.obj.position.addScaledVector(p.dir, 0.05)
      }
    }

    /* ── place rover ── */
    const pos = tmp.b.copy(up).multiplyScalar(R + height(up))
    if (rover.current) {
      rover.current.position.copy(pos)
      orient(rover.current, up, fwd)
    }

    /* ── dust trail ── */
    st.trailT += dt
    if (trail.current) {
      if (Math.abs(speed) > 1.2 && st.trailT > 0.045) {
        st.trailT = 0
        const i = st.trailI++ % TRAIL
        st.trailLife[i] = 1
        const side = tmp.c.crossVectors(up, fwd).normalize()
        st.trailPos[i].copy(pos).addScaledVector(fwd, -0.75).addScaledVector(side, (i % 2 ? 1 : -1) * 0.55).addScaledVector(up, 0.4)
      }
      for (let i = 0; i < TRAIL; i++) {
        st.trailLife[i] = Math.max(0, st.trailLife[i] - dt * 1.4)
        const l = st.trailLife[i]
        tmp.o.position.copy(st.trailPos[i])
        tmp.o.scale.setScalar(l > 0 ? 0.05 + (1 - l) * 0.22 : 0)
        tmp.o.updateMatrix()
        trail.current.setMatrixAt(i, tmp.o.matrix)
      }
      trail.current.instanceMatrix.needsUpdate = true
    }

    /* ── landing pads ── */
    let near = -1
    for (const l of landmarks) if (up.angleTo(l.pad) < 0.06) near = l.index
    if (near !== nearRef.current) {
      nearRef.current = near
      onNear(near)
    }

    /* ── camera ── */
    const portrait = size.width / size.height < 0.85
    const explore = exploring.current
    if (explore && st.exploredAt < 0) st.exploredAt = t
    const blend = explore ? Math.min(1, (t - st.exploredAt) / 2.2) : 0
    if (explore) {
      const D = portrait ? 10.5 : 8.5
      const H = portrait ? 8 : 5.4
      const desired = tmp.a.copy(pos).addScaledVector(up, H).addScaledVector(fwd, -D - Math.abs(speed) * 0.25)
      st.camPos.lerp(desired, 1 - Math.exp(-(1.2 + blend * 3) * dt))
      st.camUp.lerp(up, 1 - Math.exp(-(1 + blend * 3) * dt)).normalize()
      const look = tmp.c.copy(pos).addScaledVector(fwd, 2.5).addScaledVector(up, portrait ? 1.2 : 0.8)
      st.look.lerp(look, 1 - Math.exp(-(1.5 + blend * 5) * dt))
    } else {
      // title: a slow orbit showing the whole little world
      const orbit = dirFromLatLon(28, -20 + t * 4).multiplyScalar(portrait ? 92 : 96)
      st.camPos.lerp(orbit, 1 - Math.exp(-2 * dt))
      st.look.lerp(tmp.c.set(0, portrait ? 17 : 10, 0), 1 - Math.exp(-2 * dt))
      st.camUp.lerp(tmp.a.set(0, 1, 0), 1 - Math.exp(-2 * dt)).normalize()
    }
    camera.position.copy(st.camPos)
    if (st.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * st.shake
      camera.position.y += (Math.random() - 0.5) * st.shake
      st.shake = Math.max(0, st.shake - dt * 1.5)
    }
    camera.up.copy(st.camUp)
    camera.lookAt(st.look)

    /* ── lights follow the rover: sky light from local up, sun from above and to the side ── */
    if (hemi.current) hemi.current.position.copy(explore ? up : tmp.c.copy(st.camPos).normalize())
    if (sun.current) {
      if (explore) {
        const side = tmp.a.crossVectors(up, fwd).normalize()
        sun.current.position.copy(pos).addScaledVector(up, 16).addScaledVector(side, 9).addScaledVector(fwd, 5)
        sun.current.target.position.copy(pos)
      } else {
        // from orbit, light the face of the planet the camera is looking at
        const cd = tmp.a.copy(st.camPos).normalize()
        sun.current.position.copy(cd).multiplyScalar(45).add(tmp.c.set(-18, 22, 0))
        sun.current.target.position.set(0, 0, 0)
      }
      sun.current.target.updateMatrixWorld()
    }

    /* ── labels: show only for landmarks on the visible side and not too far ── */
    const camDir = tmp.a.copy(camera.position).normalize()
    for (const l of landmarks) {
      const el = labels[l.index]
      if (!el) continue
      const facing = l.dir.dot(camDir)
      const dist = explore ? up.angleTo(l.dir) : 0
      const show = explore && facing > 0.25 && dist < 1.25
      el.style.opacity = show ? (nearRef.current === l.index ? '1' : '0.9') : '0'
    }

    if (!st.ready) {
      st.ready = true
      onReady()
    }
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#cfe8ff', '#3b6b2e', 0.85]} />
      <ambientLight intensity={0.15} />
      <directionalLight
        ref={sun}
        intensity={2.4}
        color="#fff1d6"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-bias={-0.0005}
      />
      <Rover ref={rover} speedRef={speedRef} steerRef={steerRef} />
      <instancedMesh ref={trail} args={[undefined, undefined, TRAIL]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.6} flatShading depthWrite={false} />
      </instancedMesh>
      {props.map((p, i) => (
        <group key={i} ref={(g) => void (p.obj = g)}>
          <PropMesh kind={p.kind} />
        </group>
      ))}
      {landmarks.map((l) => (
        <LandmarkSite key={l.project.id} l={l} input={input} nearRef={nearRef} labelRef={(el) => void (labels[l.index] = el)} />
      ))}
    </>
  )
}

/* ───────────────────────── root ───────────────────────── */

function Planet({ height, paths, input }: { height: (d: THREE.Vector3) => number; paths: Arc[]; input: DriveInput }) {
  const geo = usePlanetGeometry(height, paths)
  return (
    <mesh
      geometry={geo}
      receiveShadow
      onClick={(e) => {
        if (!input.enabled) return
        e.stopPropagation()
        input.target = e.point.clone().normalize()
        input.targetLandmark = -1
      }}
    >
      <meshStandardMaterial vertexColors flatShading roughness={0.95} />
    </mesh>
  )
}

export interface WorldSceneProps {
  projects: Project[]
  input: DriveInput
  exploring: React.RefObject<boolean>
  active: boolean
  mobile: boolean
  onNear: (i: number) => void
  onReady: () => void
}

export default function WorldScene({ projects, input, exploring, active, mobile, onNear, onReady }: WorldSceneProps) {
  const landmarks = useMemo(() => buildLandmarks(projects), [projects])
  const pinArea = useMemo(() => stepToward(START, landmarks[0]?.dir ?? START, 0.33), [landmarks])
  const paths = useMemo(() => buildPaths(landmarks, START), [landmarks])
  const flats = useMemo<Flat[]>(
    () => [{ d: START, r0: 0.1, r1: 0.24 }, { d: pinArea, r0: 0.1, r1: 0.24 }, ...landmarks.map((l) => ({ d: l.dir, r0: DISTRICT + 0.01, r1: DISTRICT + 0.12 }))],
    [landmarks, pinArea],
  )
  const ground = useMemo(() => makeHeight(flats, paths), [flats, paths])
  // what you drive on: the ground, or the water surface over lagoons (the rover hovers)
  const surface = useMemo(() => (d: THREE.Vector3) => Math.max(ground(d), WATER + 0.04), [ground])
  const keepClear = useMemo(() => [START, pinArea], [pinArea])
  const scenery = useMemo(() => buildScenery(landmarks, ground, paths, keepClear), [landmarks, ground, paths, keepClear])
  const obstacles = scenery.obstacles
  const labels = useMemo<(HTMLDivElement | null)[]>(() => [], [])

  return (
    <Canvas
      shadows
      dpr={[1, mobile ? 1.6 : 2]}
      frameloop={active ? 'always' : 'never'}
      camera={{ fov: mobile ? 55 : 45, near: 0.1, far: 1200, position: [0, 30, 60] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        gl.setClearColor('#0b1a3a')
        // soft studio reflections generated in code (no download), so metal, glass and glaze read as real
        const pm = new THREE.PMREMGenerator(gl)
        scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
        scene.environmentIntensity = 0.45
        pm.dispose()
        scene.fog = new THREE.Fog('#0b1a3a', 70, 420)
      }}
    >
      <Space />
      <Planet height={ground} paths={paths} input={input} />
      <Water input={input} />
      <Plazas landmarks={landmarks} />
      <Roads paths={paths} landmarks={landmarks} surface={surface} />
      <SceneryMeshes s={scenery} surface={surface} />
      <Atmosphere exploring={exploring} />
      <Sim input={input} landmarks={landmarks} obstacles={obstacles} height={surface} exploring={exploring} onNear={onNear} onReady={onReady} labels={labels} />
    </Canvas>
  )
}
