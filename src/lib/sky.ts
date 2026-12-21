import type { Project } from '../data/projects'

export const SKY_RADIUS = 60

export interface SkyStar {
  project: Project
  index: number
  az: number // degrees
  alt: number // degrees
  dir: [number, number, number] // unit vector
  designation: string
}

const rad = (d: number) => (d * Math.PI) / 180

/** Unit direction for azimuth/altitude. az 0 = -Z (straight ahead), positive az = to the right. */
export function dirFromAzAlt(az: number, alt: number): [number, number, number] {
  const a = rad(az)
  const e = rad(alt)
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]
}

/**
 * Auto placement: a loose spiral fanning out from just right of centre, so the
 * first star is visible at once and the rest invite the visitor to look around.
 */
function autoPlace(i: number, n: number): { az: number; alt: number } {
  if (i === 0) return { az: 10, alt: 8 }
  const spread = Math.min(150, 40 + n * 14)
  const t = i / Math.max(1, n - 1)
  const side = i % 2 === 0 ? 1 : -1
  const az = side * (18 + t * spread * 0.55) + (i % 3) * 4
  const alt = 6 + Math.sin(i * 2.3) * 18 + (i % 2 ? 6 : -2)
  return { az, alt }
}

export function buildSky(projects: Project[]): SkyStar[] {
  return projects.map((p, i) => {
    const { az, alt } = p.sky ?? autoPlace(i, projects.length)
    return { project: p, index: i, az, alt, dir: dirFromAzAlt(az, alt), designation: `LAB-${String(i + 1).padStart(2, '0')}` }
  })
}

/**
 * Constellation lines: each star links to its two nearest neighbours that
 * share at least two technologies, which keeps the sky readable.
 */
export function buildLinks(stars: SkyStar[]): [number, number][] {
  const key = new Set<string>()
  const links: [number, number][] = []
  const dot = (a: SkyStar, b: SkyStar) => a.dir[0] * b.dir[0] + a.dir[1] * b.dir[1] + a.dir[2] * b.dir[2]
  for (const s of stars) {
    const techs = new Set(s.project.technologies.map((t) => t.toLowerCase()))
    stars
      .filter((o) => o !== s && o.project.technologies.filter((t) => techs.has(t.toLowerCase())).length >= 2)
      .sort((x, y) => dot(s, y) - dot(s, x))
      .slice(0, 2)
      .forEach((o) => {
        const k = [s.index, o.index].sort((m, n) => m - n).join('-')
        if (!key.has(k)) {
          key.add(k)
          links.push([s.index, o.index])
        }
      })
  }
  return links
}

/** Shortest signed angle difference in degrees (-180..180). */
export const angleDiff = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180
