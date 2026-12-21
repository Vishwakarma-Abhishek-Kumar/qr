import * as THREE from 'three'
import type { Project } from '../../data/projects'

export const R = 20 // planet radius
const D2R = Math.PI / 180

export type LandmarkKind = 'radio' | 'cards' | 'arena' | 'oven' | 'arch' | 'bar' | 'house' | 'beacon'

const kindByThumb: Record<string, LandmarkKind> = {
  waves: 'radio',
  cards: 'cards',
  arena: 'arena',
  slices: 'oven',
  rings: 'arch',
  menu: 'bar',
  grid: 'house',
}

export interface Landmark {
  project: Project
  index: number
  kind: LandmarkKind
  dir: THREE.Vector3 // unit vector of the landmark centre
  pad: THREE.Vector3 // unit vector of its landing pad (in front, toward the start)
  facing: THREE.Vector3 // tangent direction the landmark faces
  radius: number // collision radius, in radians
}

export function dirFromLatLon(lat: number, lon: number) {
  const la = lat * D2R
  const lo = lon * D2R
  return new THREE.Vector3(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo))
}

/** Move a unit vector `from` toward `to` by `ang` radians along the great circle. */
export function stepToward(from: THREE.Vector3, to: THREE.Vector3, ang: number) {
  const axis = new THREE.Vector3().crossVectors(from, to)
  if (axis.lengthSq() < 1e-8) return from.clone()
  axis.normalize()
  return from.clone().applyAxisAngle(axis, ang)
}

/** Tangent direction at `at` pointing toward `to`. */
export function tangentToward(at: THREE.Vector3, to: THREE.Vector3) {
  const t = to.clone().sub(at.clone().multiplyScalar(at.dot(to)))
  return t.lengthSq() < 1e-8 ? new THREE.Vector3(1, 0, 0) : t.normalize()
}

export const START = dirFromLatLon(52, 8)

/** Landmarks sit on a band around the equator, so from the start you see them on the horizon. */
export function buildLandmarks(projects: Project[]): Landmark[] {
  const n = projects.length
  return projects.map((p, i) => {
    const lon = (i * 360) / n + (i % 2 ? 12 : -6)
    const lat = 14 * Math.sin(i * 1.9) + (i === 0 ? 8 : 0)
    const dir = dirFromLatLon(lat, lon)
    const facing = tangentToward(dir, dirFromLatLon(lat + 40, lon)) // face "north", toward the start area
    const pad = stepToward(dir, dir.clone().add(facing), 0.21)
    return { project: p, index: i, kind: kindByThumb[p.thumbnail] ?? 'beacon', dir, pad, facing, radius: 0.088 }
  })
}

/** Water surface, as a height offset from R. Anything lower is lagoon. */
export const WATER = -0.55

/** Big landscape features, placed well away from the landmark band. */
export const LAGOONS = [dirFromLatLon(-42, 35), dirFromLatLon(-30, 215), dirFromLatLon(48, 175)]
const RIDGE = [dirFromLatLon(-52, 245), dirFromLatLon(-60, 270), dirFromLatLon(-55, 297), dirFromLatLon(-47, 322)]
export const CRATER = dirFromLatLon(-74, 120)

/** A great-circle road segment. */
export interface Arc {
  a: THREE.Vector3
  b: THREE.Vector3
  n: THREE.Vector3
  len: number
}
export const makeArc = (a: THREE.Vector3, b: THREE.Vector3): Arc => ({ a, b, n: new THREE.Vector3().crossVectors(a, b).normalize(), len: a.angleTo(b) })

const _p = new THREE.Vector3()
/** Angular distance from `d` to the arc (Infinity when `d` is beyond its ends). */
export function distToArc(d: THREE.Vector3, arc: Arc) {
  const off = d.dot(arc.n)
  _p.copy(d).addScaledVector(arc.n, -off)
  if (_p.lengthSq() < 1e-8) return Infinity
  _p.normalize()
  if (_p.angleTo(arc.a) + _p.angleTo(arc.b) > arc.len + 1e-4) return Math.min(d.angleTo(arc.a), d.angleTo(arc.b))
  return Math.abs(Math.asin(THREE.MathUtils.clamp(off, -1, 1)))
}
export const distToPaths = (d: THREE.Vector3, arcs: Arc[]) => arcs.reduce((m, a) => Math.min(m, distToArc(d, a)), Infinity)

/** Roads: a ring joining every landing pad, plus a road from the start to the first one. */
export function buildPaths(landmarks: Landmark[], start: THREE.Vector3): Arc[] {
  const arcs: Arc[] = []
  for (let i = 0; i < landmarks.length; i++) arcs.push(makeArc(landmarks[i].pad, landmarks[(i + 1) % landmarks.length].pad))
  if (landmarks[0]) arcs.push(makeArc(start, landmarks[0].pad))
  return arcs
}

export const DISTRICT = 0.3 // radius of each project's plaza, in radians

export interface Flat {
  d: THREE.Vector3
  r0: number
  r1: number
}

/** Ground height: rolling hills, lagoons, a ridge and a crater; flattened under plazas and eased along roads. */
export function makeHeight(flats: Flat[], paths: Arc[]) {
  const ss = THREE.MathUtils.smoothstep
  return (d: THREE.Vector3) => {
    let h =
      (Math.sin(3.1 * d.x + 1.3) * Math.sin(2.7 * d.y + 0.4) * 0.55 +
        Math.sin(4.3 * d.z + 0.5) * Math.cos(3.3 * d.x) * 0.35 +
        Math.sin(7.1 * d.x + 2.2 * d.z + 1.1) * 0.12) *
      0.8
    for (const l of LAGOONS) h -= 1.7 * (1 - ss(d.angleTo(l), 0.1, 0.36))
    for (const r of RIDGE) {
      const a = d.angleTo(r) / 0.13
      h += 1.5 * Math.exp(-a * a)
    }
    const c = d.angleTo(CRATER)
    h += 1.5 * Math.exp(-(((c - 0.17) / 0.06) ** 2)) - 0.6 * (1 - ss(c, 0.05, 0.15))
    let f = 1
    for (const fl of flats) f = Math.min(f, ss(d.angleTo(fl.d), fl.r0, fl.r1))
    f = Math.min(f, 0.3 + 0.7 * ss(distToPaths(d, paths), 0.03, 0.11))
    return h * f
  }
}

/** Small deterministic random generator so the world is the same on every visit. */
export function rng(seed = 7) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export type { DriveInput } from './input'
