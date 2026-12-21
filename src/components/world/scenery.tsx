import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useFrame } from '@react-three/fiber'
import { DISTRICT, R, WATER, distToPaths, rng, tangentToward, type Arc, type DriveInput, type Landmark } from './terrain'

/* ───────────── helpers ───────────── */

const mB = new THREE.Matrix4()
const vx = new THREE.Vector3()
const vz = new THREE.Vector3()
export function orient(obj: THREE.Object3D, up: THREE.Vector3, fwd: THREE.Vector3) {
  vx.crossVectors(up, fwd).normalize()
  vz.crossVectors(vx, up)
  mB.makeBasis(vx, up, vz)
  obj.quaternion.setFromRotationMatrix(mB)
}

export function randomDir(r: () => number) {
  const u = r() * 2 - 1
  const th = r() * Math.PI * 2
  const s = Math.sqrt(1 - u * u)
  return new THREE.Vector3(s * Math.cos(th), u, s * Math.sin(th))
}

/** Non-indexed copy of a geometry with one flat vertex colour, ready to merge. */
export function paint(g: THREE.BufferGeometry, color: string) {
  const n = g.index ? g.toNonIndexed() : g
  const c = new THREE.Color(color)
  const col = new Float32Array(n.attributes.position.count * 3)
  for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i)
  n.setAttribute('color', new THREE.BufferAttribute(col, 3))
  n.deleteAttribute('uv')
  return n
}
export const merge = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts)!
  g.computeVertexNormals()
  return g
}

/* ───────────── model geometries (all procedural) ───────────── */

const noise3 = (x: number, y: number, z: number) =>
  Math.sin(x * 3.1 + y * 1.7 + 0.3) * Math.sin(y * 2.3 + z * 3.7 + 1.1) * Math.sin(z * 2.9 + x * 1.3 + 2.2)

/** A lumpy, organic sphere: the same position always moves the same way, so seams stay closed. */
function blob(r: number, amp: number, seed: number, detail = 2) {
  const g = new THREE.IcosahedronGeometry(r, detail)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = noise3(v.x / r * 1.6 + seed, v.y / r * 1.6 - seed, v.z / r * 1.6 + seed * 0.5)
    v.multiplyScalar(1 + amp * n)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}

/** Vertex colours as a vertical gradient (dark underside, sunlit top) with a little variation. */
function shade(g: THREE.BufferGeometry, bottom: string, top: string, y0: number, y1: number, jitter = 0.06) {
  const n = g.index ? g.toNonIndexed() : g
  n.deleteAttribute('uv')
  const a = new THREE.Color(bottom)
  const b = new THREE.Color(top)
  const c = new THREE.Color()
  const p = n.attributes.position
  const col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const t = THREE.MathUtils.clamp((p.getY(i) - y0) / (y1 - y0), 0, 1)
    const j = 1 + jitter * noise3(p.getX(i) * 7, p.getY(i) * 7, p.getZ(i) * 7)
    c.copy(a).lerp(b, t * t * (3 - 2 * t)).multiplyScalar(j)
    col.set([c.r, c.g, c.b], i * 3)
  }
  n.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return n
}

/** Merge parts and weld them so lighting is smooth, not faceted. */
function smooth(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts.map((p) => {
    if (!p.attributes.normal) p.computeVertexNormals()
    return p
  }))!
  g.deleteAttribute('normal')
  const w = mergeVertices(g, 1e-4)
  w.computeVertexNormals()
  return w
}

/** A gently tapering, slightly curved trunk. */
function trunk(h: number, r0: number, r1: number, bend: number, bottom: string, top: string, seg = 6) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 8, seg)
  g.translate(0, h / 2, 0)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / h
    p.setX(i, p.getX(i) + bend * y * y)
  }
  return shade(g, bottom, top, 0, h, 0.12)
}

function broadleafGeo(dark: string, light: string, barkA = '#4a3324', barkB = '#77583e') {
  const parts = [trunk(1.15, 0.12, 0.06, 0.08, barkA, barkB)]
  for (const [ang, tilt] of [
    [0.4, 0.7],
    [2.6, 0.8],
  ]) {
    const b = new THREE.CylinderGeometry(0.03, 0.05, 0.55, 6)
    b.translate(0, 0.27, 0)
    b.rotateZ(tilt)
    b.rotateY(ang)
    b.translate(0.04, 0.8, 0)
    parts.push(shade(b, barkA, barkB, 0.7, 1.2))
  }
  const blobs: [number, number, number, number][] = [
    [0, 1.55, 0, 0.62],
    [0.42, 1.3, 0.15, 0.45],
    [-0.38, 1.35, -0.2, 0.47],
    [0.1, 1.25, -0.42, 0.42],
    [-0.15, 1.3, 0.4, 0.4],
    [0.12, 1.95, 0.05, 0.38],
  ]
  blobs.forEach(([x, y, z, r], i) => {
    const g = blob(r, 0.16, i * 1.7)
    g.translate(x, y, z)
    parts.push(shade(g, dark, light, 0.85, 2.25, 0.1))
  })
  return smooth(parts)
}

function pineGeo() {
  const parts = [trunk(0.9, 0.08, 0.05, 0, '#3e2a1d', '#5e4330')]
  const tiers = 5
  for (let k = 0; k < tiers; k++) {
    const r = 0.75 - k * 0.13
    const h = 0.75 - k * 0.07
    const g = new THREE.ConeGeometry(r, h, 10, 2, true)
    const p = g.attributes.position
    // ragged, drooping lower rim
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < -h / 2 + 0.01) {
        const a = Math.atan2(p.getZ(i), p.getX(i))
        p.setY(i, p.getY(i) - 0.08 - 0.06 * Math.sin(a * 5 + k))
      }
    }
    g.translate(0, 0.55 + k * 0.38 + h / 2, 0)
    parts.push(shade(g, '#1d4d33', '#4f9a5e', 0.5, 2.6, 0.12))
    const cap = new THREE.CircleGeometry(r * 0.98, 10)
    cap.rotateX(Math.PI / 2)
    cap.translate(0, 0.55 + k * 0.38 - 0.06, 0)
    parts.push(shade(cap, '#163d29', '#1d4d33', 0, 3))
  }
  return smooth(parts)
}

function palmGeo() {
  const parts: THREE.BufferGeometry[] = []
  // ringed trunk, leaning as it rises
  const rings = 9
  for (let i = 0; i < rings; i++) {
    const t = i / rings
    const seg = new THREE.CylinderGeometry(0.085 - t * 0.03, 0.1 - t * 0.03, 0.27, 8)
    seg.translate(t * t * 0.45, 0.13 + i * 0.255, 0)
    parts.push(shade(seg, i % 2 ? '#8b6a48' : '#a5815a', i % 2 ? '#7a5c3d' : '#b38f66', 0, 3, 0.1))
  }
  const top = new THREE.Vector3(0.45, 2.35, 0)
  // fronds: a drooping midrib with a folded strip of leaflets
  const fronds = 9
  for (let f = 0; f < fronds; f++) {
    const L = 1.45 + (f % 3) * 0.15
    const segs = 10
    const pos: number[] = []
    const col: number[] = []
    const base = new THREE.Color('#2f7a35')
    const tip = new THREE.Color('#8fd45c')
    const c = new THREE.Color()
    for (let s = 0; s <= segs; s++) {
      const t = s / segs
      const x = t * L
      const y = Math.sin(t * Math.PI * 0.55) * 0.35 - t * t * (0.75 + (f % 2) * 0.2)
      const w = 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.02
      c.copy(base).lerp(tip, t)
      pos.push(x, y, 0, x, y - 0.07 * (1 - t), w, x, y - 0.07 * (1 - t), -w)
      for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b)
    }
    const idx: number[] = []
    for (let s = 0; s < segs; s++) {
      const a = s * 3
      const b = (s + 1) * 3
      idx.push(a, b, a + 1, a + 1, b, b + 1, a, a + 2, b, b, a + 2, b + 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    g.rotateY((f / fronds) * Math.PI * 2 + (f % 2) * 0.2)
    g.translate(top.x, top.y, top.z)
    const n = g.toNonIndexed()
    n.computeVertexNormals()
    parts.push(n)
  }
  for (let k = 0; k < 4; k++) {
    const c = new THREE.SphereGeometry(0.085, 10, 8)
    const a = (k / 4) * Math.PI * 2
    c.translate(top.x + Math.cos(a) * 0.12, top.y - 0.1, top.z + Math.sin(a) * 0.12)
    parts.push(shade(c, '#4a3020', '#7a5232', top.y - 0.2, top.y))
  }
  return mergeGeometries(parts)!
}

/** A clump of curved, tapering grass blades. */
function grassGeo(withFlowers: boolean) {
  const r = rng(withFlowers ? 77 : 33)
  const parts: THREE.BufferGeometry[] = []
  const blades = withFlowers ? 7 : 11
  for (let b = 0; b < blades; b++) {
    const h = 0.32 + r() * 0.3
    const w = 0.035 + r() * 0.02
    const bend = (r() - 0.3) * 0.22
    const pos: number[] = []
    const segs = 4
    for (let s = 0; s <= segs; s++) {
      const t = s / segs
      const x = bend * t * t
      const ww = w * (1 - t * 0.92)
      pos.push(x - ww, t * h, 0, x + ww, t * h, 0)
    }
    const idx: number[] = []
    for (let s = 0; s < segs; s++) {
      const a = s * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.rotateY(r() * Math.PI * 2)
    g.translate((r() - 0.5) * 0.18, 0, (r() - 0.5) * 0.18)
    g.computeVertexNormals()
    parts.push(shade(g, '#2f6a28', r() < 0.5 ? '#9edc66' : '#b6e27a', 0, 0.6, 0.08))
  }
  if (withFlowers) {
    const cols = ['#ffffff', '#ffd84a', '#ff9ec4', '#c4a5ff']
    for (let k = 0; k < 3; k++) {
      const h = 0.45 + r() * 0.2
      const x = (r() - 0.5) * 0.2
      const z = (r() - 0.5) * 0.2
      const stem = new THREE.CylinderGeometry(0.008, 0.01, h, 4)
      stem.translate(x, h / 2, z)
      parts.push(shade(stem, '#3f7a2f', '#5e9a3f', 0, h))
      const head = new THREE.IcosahedronGeometry(0.05, 1)
      head.scale(1, 0.55, 1)
      head.translate(x, h, z)
      const cc = cols[k % cols.length]
      parts.push(shade(head, cc, cc, 0, 1, 0.05))
      const eye = new THREE.SphereGeometry(0.018, 6, 4)
      eye.translate(x, h + 0.02, z)
      parts.push(shade(eye, '#f2a93b', '#f2a93b', 0, 1, 0))
    }
  }
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!
}

function bushGeo() {
  const parts: THREE.BufferGeometry[] = []
  const blobs: [number, number, number, number][] = [
    [0, 0.26, 0, 0.36],
    [0.3, 0.19, 0.1, 0.27],
    [-0.27, 0.2, -0.12, 0.29],
    [0.05, 0.18, -0.3, 0.24],
    [-0.08, 0.17, 0.3, 0.23],
  ]
  blobs.forEach(([x, y, z, r], i) => {
    const g = blob(r, 0.18, i * 2.3 + 5)
    g.scale(1, 0.85, 1)
    g.translate(x, y, z)
    parts.push(shade(g, '#24572c', '#74b956', -0.05, 0.6, 0.1))
  })
  const r = rng(13)
  for (let k = 0; k < 9; k++) {
    const a = r() * Math.PI * 2
    const e = 0.2 + r() * 0.9
    const berry = new THREE.SphereGeometry(0.03, 6, 4)
    berry.translate(Math.cos(a) * Math.cos(e) * 0.38, 0.22 + Math.sin(e) * 0.3, Math.sin(a) * Math.cos(e) * 0.38)
    parts.push(shade(berry, '#e2485a', '#ff7a8a', 0, 1, 0))
  }
  return smooth(parts)
}

function rockGeo() {
  const g = blob(0.6, 0.28, 3.3, 3)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.35)
  const n = g.toNonIndexed()
  n.deleteAttribute('uv')
  const col = new Float32Array(n.attributes.position.count * 3)
  const stone = new THREE.Color('#a39d92')
  const pale = new THREE.Color('#d6cfc2')
  const moss = new THREE.Color('#6d9a48')
  const c = new THREE.Color()
  const v = new THREE.Vector3()
  for (let i = 0; i < n.attributes.position.count; i++) {
    v.fromBufferAttribute(n.attributes.position, i)
    const k = noise3(v.x * 5, v.y * 5, v.z * 5)
    c.copy(stone).lerp(pale, 0.5 + 0.5 * k)
    const up = v.y / 0.6
    if (up > 0.35) c.lerp(moss, THREE.MathUtils.clamp((up - 0.35) * 2.2 + k * 0.3, 0, 0.85))
    col.set([c.r, c.g, c.b], i * 3)
  }
  n.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return smooth([n])
}

function lampGeo() {
  const post = new THREE.CylinderGeometry(0.035, 0.05, 1.15, 8)
  post.translate(0, 0.575, 0)
  const cap = new THREE.CylinderGeometry(0.12, 0.08, 0.06, 8)
  cap.translate(0, 1.36, 0)
  return merge([paint(post, '#24384a'), paint(cap, '#24384a')])
}

/* ───────────── wind ───────────── */

const wind = { value: 0 }
/** Sway geometry above its base, more at the top, out of phase per instance. */
function windMaterial(amp: number, side: THREE.Side = THREE.FrontSide) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side })
  if (amp > 0)
    m.onBeforeCompile = (s) => {
      s.uniforms.uWind = wind
      s.uniforms.uAmp = { value: amp }
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWind;\nuniform float uAmp;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float ph = instanceMatrix[3].x * 0.6 + instanceMatrix[3].z * 0.45 + instanceMatrix[3].y * 0.3;
          #else
            float ph = 0.0;
          #endif
          float hh = max(position.y, 0.0);
          float sw = (sin(uWind * 1.7 + ph) + 0.35 * sin(uWind * 3.1 + ph * 1.7)) * uAmp * hh * hh;
          transformed.x += sw;
          transformed.z += sw * 0.45;`,
        )
    }
  return m
}

/* ───────────── placement ───────────── */

export interface Obstacle {
  dir: THREE.Vector3
  r: number
}
interface Item {
  dir: THREE.Vector3
  s: number
  spin: number
  tilt: number
  tint: number
}
export interface Scenery {
  palms: Item[]
  trees: Item[]
  pines: Item[]
  blossoms: Item[]
  bushes: Item[]
  rocks: Item[]
  grass: Item[]
  flowers: Item[]
  lamps: { dir: THREE.Vector3; fwd: THREE.Vector3 }[]
  obstacles: Obstacle[]
}

export function buildScenery(landmarks: Landmark[], ground: (d: THREE.Vector3) => number, paths: Arc[], keepClear: THREE.Vector3[]): Scenery {
  const r = rng(42)
  const placed: { d: THREE.Vector3; gap: number }[] = []
  const free = (d: THREE.Vector3, gap: number, roadGap: number) => {
    const h = ground(d)
    if (h < WATER + 0.18) return false
    if (landmarks.some((l) => d.angleTo(l.dir) < DISTRICT + 0.03)) return false
    if (keepClear.some((k) => d.angleTo(k) < 0.15)) return false
    if (distToPaths(d, paths) < roadGap) return false
    return placed.every((p) => d.angleTo(p.d) > Math.max(gap, p.gap))
  }
  const scatter = (n: number, gap: number, roadGap: number, prefer?: (h: number) => number) => {
    const out: Item[] = []
    let guard = 0
    while (out.length < n && guard++ < n * 80) {
      const d = randomDir(r)
      if (!free(d, gap, roadGap)) continue
      if (prefer && r() > prefer(ground(d))) continue
      placed.push({ d, gap })
      out.push({ dir: d, s: 0.75 + r() * 0.6, spin: r() * Math.PI * 2, tilt: (r() - 0.5) * 0.25, tint: r() })
    }
    return out
  }
  // palms like the shoreline; round trees and blossoms the higher ground
  const palms = scatter(34, 0.06, 0.07, (h) => (h < WATER + 0.7 ? 1 : 0.25))
  const pines = scatter(18, 0.06, 0.07, (h) => (h > 0.35 ? 1 : 0.08))
  const trees = scatter(20, 0.07, 0.07, (h) => (h > 0 ? 1 : 0.3))
  const blossoms = scatter(18, 0.07, 0.07)
  const rocks = scatter(30, 0.05, 0.06)
  const bushes = scatter(52, 0.035, 0.05)
  const flowers = scatter(180, 0.012, 0.045)
  const grass = scatter(1000, 0.009, 0.042)

  // lamp posts along the roads, alternating sides
  const lamps: { dir: THREE.Vector3; fwd: THREE.Vector3 }[] = []
  for (const arc of paths) {
    const steps = Math.floor(arc.len / 0.12)
    for (let i = 1; i < steps; i++) {
      const t = i / steps
      const p = arc.a.clone().applyAxisAngle(arc.n, arc.len * t)
      if (landmarks.some((l) => p.angleTo(l.dir) < DISTRICT + 0.02) || keepClear.some((k) => p.angleTo(k) < 0.1)) continue
      const side = i % 2 ? 1 : -1
      const d = p.clone().applyAxisAngle(tangentToward(p, arc.b), side * (0.75 / R))
      lamps.push({ dir: d.normalize(), fwd: tangentToward(d, arc.b) })
    }
  }

  const obstacles: Obstacle[] = [
    ...landmarks.map((l) => ({ dir: l.dir, r: l.radius })),
    ...palms.map((t) => ({ dir: t.dir, r: 0.008 * t.s })),
    ...trees.map((t) => ({ dir: t.dir, r: 0.011 * t.s })),
    ...pines.map((t) => ({ dir: t.dir, r: 0.008 * t.s })),
    ...blossoms.map((t) => ({ dir: t.dir, r: 0.011 * t.s })),
    ...rocks.filter((k) => k.s > 1.15).map((k) => ({ dir: k.dir, r: 0.013 * k.s })),
    ...lamps.map((l) => ({ dir: l.dir, r: 0.004 })),
  ]
  return { palms, trees, pines, blossoms, bushes, rocks, grass, flowers, lamps, obstacles }
}

/* ───────────── instanced renderer ───────────── */

function Instances({
  items,
  geo,
  surface,
  scale = 1,
  sink = 0.04,
  cast = true,
  tints,
  sway = 0,
  double = false,
}: {
  items: Item[]
  geo: THREE.BufferGeometry
  surface: (d: THREE.Vector3) => number
  scale?: number
  sink?: number
  cast?: boolean
  tints?: string[]
  sway?: number
  double?: boolean
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const mat = useMemo(() => windMaterial(sway, double ? THREE.DoubleSide : THREE.FrontSide), [sway, double])
  useEffect(() => {
    const m = ref.current!
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    const north = new THREE.Vector3(0, 1, 0.01)
    items.forEach((t, i) => {
      o.position.copy(t.dir).multiplyScalar(R + surface(t.dir) - sink)
      orient(o, t.dir, tangentToward(t.dir, north))
      o.rotateY(t.spin)
      o.rotateX(t.tilt)
      o.scale.setScalar(t.s * scale)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      if (tints) m.setColorAt(i, c.set(tints[Math.floor(t.tint * tints.length)]))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [items, surface, scale, sink, tints])
  return <instancedMesh ref={ref} args={[geo, mat, items.length]} castShadow={cast} receiveShadow />
}

const ROCK_TINTS = ['#ffffff', '#f1ece2', '#e2ddd2', '#e8efe0']
const LEAF_TINTS = ['#ffffff', '#f2fbe8', '#e6f2d8', '#fff8e0']
const BLOSSOM_TINTS = ['#ffffff', '#fff0f6', '#fde6ff']

export function SceneryMeshes({ s, surface }: { s: Scenery; surface: (d: THREE.Vector3) => number }) {
  const g = useMemo(
    () => ({
      palm: palmGeo(),
      tree: broadleafGeo('#2c6a33', '#86cc5c'),
      pine: pineGeo(),
      blossom: broadleafGeo('#d9709b', '#ffd3e4', '#3d2a20', '#6b4a36'),
      bush: bushGeo(),
      rock: rockGeo(),
      grass: grassGeo(false),
      flowers: grassGeo(true),
    }),
    [],
  )
  useFrame((_, dt) => {
    wind.value += dt
  })
  return (
    <>
      <Instances items={s.palms} geo={g.palm} surface={surface} sway={0.012} double />
      <Instances items={s.trees} geo={g.tree} surface={surface} sway={0.01} tints={LEAF_TINTS} />
      <Instances items={s.pines} geo={g.pine} surface={surface} sway={0.006} tints={LEAF_TINTS} />
      <Instances items={s.blossoms} geo={g.blossom} surface={surface} sway={0.01} tints={BLOSSOM_TINTS} />
      <Instances items={s.rocks} geo={g.rock} surface={surface} scale={0.6} sink={0.1} tints={ROCK_TINTS} />
      <Instances items={s.bushes} geo={g.bush} surface={surface} scale={0.9} sway={0.05} tints={LEAF_TINTS} />
      <Instances items={s.grass} geo={g.grass} surface={surface} cast={false} sink={0.02} sway={0.55} double tints={LEAF_TINTS} />
      <Instances items={s.flowers} geo={g.flowers} surface={surface} cast={false} sink={0.02} sway={0.45} double />
      <Lamps lamps={s.lamps} surface={surface} />
    </>
  )
}

function Lamps({ lamps, surface }: { lamps: Scenery['lamps']; surface: (d: THREE.Vector3) => number }) {
  const posts = useRef<THREE.InstancedMesh>(null)
  const bulbs = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(lampGeo, [])
  useEffect(() => {
    const o = new THREE.Object3D()
    lamps.forEach((l, i) => {
      o.position.copy(l.dir).multiplyScalar(R + surface(l.dir) - 0.02)
      orient(o, l.dir, l.fwd)
      o.scale.setScalar(1)
      o.updateMatrix()
      posts.current!.setMatrixAt(i, o.matrix)
      o.translateY(1.27)
      o.updateMatrix()
      bulbs.current!.setMatrixAt(i, o.matrix)
    })
    posts.current!.instanceMatrix.needsUpdate = true
    bulbs.current!.instanceMatrix.needsUpdate = true
    posts.current!.computeBoundingSphere()
    bulbs.current!.computeBoundingSphere()
  }, [lamps, surface])
  return (
    <>
      <instancedMesh ref={posts} args={[geo, undefined, lamps.length]} castShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={bulbs} args={[undefined, undefined, lamps.length]}>
        <sphereGeometry args={[0.1, 10, 8]} />
        <meshStandardMaterial color="#fff3c4" emissive="#ffd27a" emissiveIntensity={2.2} toneMapped={false} />
      </instancedMesh>
    </>
  )
}

/* ───────────── water ───────────── */

export function Water({ input }: { input: DriveInput }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  return (
    <mesh
      onClick={(e) => {
        if (!input.enabled) return
        e.stopPropagation()
        input.target = e.point.clone().normalize()
        input.targetLandmark = -1
      }}
    >
      <sphereGeometry args={[R + WATER, 96, 64]} />
      <meshStandardMaterial ref={mat} color="#3cc6c4" emissive="#0f5f6a" emissiveIntensity={0.35} roughness={0.12} metalness={0.15} transparent opacity={0.82} />
    </mesh>
  )
}

/* ───────────── roads ───────────── */

export function Roads({ paths, landmarks, surface }: { paths: Arc[]; landmarks: Landmark[]; surface: (d: THREE.Vector3) => number }) {
  const geo = useMemo(() => {
    const pos: number[] = []
    const col: number[] = []
    const idx: number[] = []
    const edge = new THREE.Color('#d9bf86')
    const mid = new THREE.Color('#f1e0b2')
    const W = 0.55 / R
    const inDistrict = (p: THREE.Vector3) => landmarks.some((l) => p.angleTo(l.dir) < DISTRICT - 0.015)
    for (const arc of paths) {
      const steps = Math.max(2, Math.ceil(arc.len / 0.012))
      let prev = -1
      for (let i = 0; i <= steps; i++) {
        const p = arc.a.clone().applyAxisAngle(arc.n, (arc.len * i) / steps)
        if (inDistrict(p)) {
          prev = -1
          continue
        }
        const base = pos.length / 3
        for (const [k, w] of [
          [0, -W],
          [1, 0],
          [2, W],
        ] as const) {
          const q = p.clone().addScaledVector(arc.n, w).normalize()
          q.multiplyScalar(R + surface(q) + 0.06)
          pos.push(q.x, q.y, q.z)
          const c = k === 1 ? mid : edge
          col.push(c.r, c.g, c.b)
        }
        if (prev >= 0) {
          for (let k = 0; k < 2; k++) {
            const a = prev + k
            const b = base + k
            idx.push(a, b, a + 1, a + 1, b, b + 1)
          }
        }
        prev = base
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }, [paths, landmarks, surface])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors roughness={1} polygonOffset polygonOffsetFactor={-2} side={THREE.DoubleSide} />
    </mesh>
  )
}

/* ───────────── districts: a mosaic plaza under each landmark ───────────── */

function plazaTexture(hue: string, style: number) {
  const W = 1024
  const H = 256
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')!
  const cream = new THREE.Color('#f6e7c4')
  const h = new THREE.Color(hue)
  const light = cream.clone().lerp(h, 0.45).getStyle()
  const mid = cream.clone().lerp(h, 0.75).getStyle()
  const creamS = cream.getStyle()
  ctx.fillStyle = '#d6bf8e' // grout
  ctx.fillRect(0, 0, W, H)
  const rows = 11
  const rh = H / rows
  const r = rng(11 + style)
  for (let i = 0; i < rows; i++) {
    const rad = (i + 0.5) / rows
    const n = Math.max(6, Math.round(8 + 64 * rad))
    const tw = W / n
    for (let j = 0; j < n; j++) {
      let fill = creamS
      if (i === 0) fill = mid
      else if (i >= rows - 2) fill = i === rows - 1 ? '#c9a86a' : '#e2c995'
      else if (style === 0) fill = r() < 0.35 ? light : r() < 0.15 ? mid : creamS
      else if (style === 1) fill = i % 3 === 1 ? light : i % 3 === 2 ? creamS : '#efdcb0'
      else fill = Math.sin((j / n) * Math.PI * 2 * 8) > 0.45 ? light : creamS
      ctx.fillStyle = fill
      ctx.fillRect(j * tw + 1.5, i * rh + 1.5, tw - 3, rh - 3)
    }
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function Plazas({ landmarks }: { landmarks: Landmark[] }) {
  const geo = useMemo(() => new THREE.SphereGeometry(R + 0.035, 72, 10, 0, Math.PI * 2, 0, DISTRICT), [])
  const tex = useMemo(() => landmarks.map((l, i) => plazaTexture(l.project.hue, i % 3)), [landmarks])
  return (
    <>
      {landmarks.map((l, i) => (
        <group key={l.index} ref={(g) => void (g && orient(g, l.dir, l.facing))}>
          <mesh geometry={geo} receiveShadow>
            <meshStandardMaterial map={tex[i]} roughness={0.9} polygonOffset polygonOffsetFactor={-1} />
          </mesh>
        </group>
      ))}
    </>
  )
}
