/**
 * Generated project covers. Pure functions that return SVG markup, so the
 * same art is used by the DOM cards and as textures in the 3D Universe view.
 * No image files to download: fast on phones, sharp at any size.
 */

export type CoverPreset = 'waves' | 'rings' | 'slices' | 'arena' | 'cards' | 'menu' | 'orbit' | 'grid'

const W = 640
const H = 400

function frame(uid: string, hue: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<radialGradient id="bg${uid}" cx="30%" cy="20%" r="95%"><stop offset="0" stop-color="${hue}" stop-opacity=".38"/><stop offset=".55" stop-color="#0d0d16"/><stop offset="1" stop-color="#07070b"/></radialGradient>
<linearGradient id="ln${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hue}"/><stop offset="1" stop-color="#e0f2fe"/></linearGradient>
<filter id="gl${uid}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg${uid})"/>
${grid(hue)}
<g filter="url(#gl${uid})" stroke="url(#ln${uid})" fill="none" stroke-linecap="round">${body}</g>
</svg>`
}

function grid(hue: string): string {
  let d = ''
  for (let x = 40; x < W; x += 40) d += `M${x} 0V${H}`
  for (let y = 40; y < H; y += 40) d += `M0 ${y}H${W}`
  return `<path d="${d}" stroke="${hue}" stroke-opacity=".07" stroke-width="1"/>`
}

const bodies: Record<CoverPreset, (hue: string) => string> = {
  // Dhun: radio dial + sound waves
  waves: (hue) => {
    let s = ''
    for (let i = 0; i < 5; i++) {
      const a = 18 + i * 10
      const y = 210 + i * 6
      s += `<path d="M20 ${y} C 120 ${y - a}, 200 ${y + a}, 320 ${y} S 520 ${y - a}, 620 ${y}" stroke-width="${2.6 - i * 0.4}" opacity="${1 - i * 0.16}"/>`
    }
    s += `<rect x="150" y="80" width="340" height="44" rx="22" stroke-width="2" opacity=".7"/>`
    for (let i = 0; i < 17; i++) s += `<path d="M${170 + i * 19} ${i % 4 === 0 ? 92 : 98}V112" stroke-width="1.5" opacity=".7"/>`
    s += `<path d="M372 84V120" stroke="${hue}" stroke-width="4"/>`
    return s
  },
  // Wedding: interlocked rings + sparkle
  rings: () =>
    `<circle cx="275" cy="215" r="82" stroke-width="5"/><circle cx="365" cy="215" r="82" stroke-width="5"/>
     <path d="M320 70 l8 18 18 8 -18 8 -8 18 -8 -18 -18 -8 18 -8z" stroke-width="2"/>
     <circle cx="320" cy="215" r="150" stroke-width="1" opacity=".25" stroke-dasharray="2 10"/>`,
  // Pizza: sliced disc
  slices: () => {
    let s = `<circle cx="320" cy="205" r="135" stroke-width="5"/><circle cx="320" cy="205" r="112" stroke-width="1.5" opacity=".5"/>`
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      s += `<path d="M320 205 L${320 + Math.cos(a) * 135} ${205 + Math.sin(a) * 135}" stroke-width="2" opacity=".8"/>`
    }
    const dots = [[270, 160], [370, 170], [300, 260], [360, 250], [250, 220], [390, 215], [320, 130], [325, 290]]
    for (const [x, y] of dots) s += `<circle cx="${x}" cy="${y}" r="9" stroke-width="2.5"/>`
    return s
  },
  // Stadium: tiered arena seen from above
  arena: () => {
    let s = ''
    for (let i = 0; i < 5; i++) s += `<ellipse cx="320" cy="215" rx="${90 + i * 38}" ry="${50 + i * 24}" stroke-width="${3 - i * 0.4}" opacity="${1 - i * 0.14}"/>`
    s += `<rect x="270" y="190" width="100" height="50" rx="6" stroke-width="2"/><path d="M320 190V240" stroke-width="1.5"/>`
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      s += `<path d="M${320 + Math.cos(a) * 128} ${215 + Math.sin(a) * 74} L${320 + Math.cos(a) * 242} ${215 + Math.sin(a) * 146}" stroke-width="1" opacity=".35"/>`
    }
    return s
  },
  // CardVerse: fanned cards
  cards: () => {
    let s = ''
    const rots = [-24, -12, 0, 12, 24]
    rots.forEach((r, i) => {
      s += `<g transform="rotate(${r} 320 400)"><rect x="262" y="110" width="116" height="168" rx="12" stroke-width="${i === 2 ? 4 : 2}" opacity="${i === 2 ? 1 : 0.55}"/></g>`
    })
    s += `<path d="M320 168 l18 26 -18 26 -18 -26z" stroke-width="3"/>`
    return s
  },
  // Menu: drink glass + list lines
  menu: () =>
    `<path d="M190 110 H300 L262 205 V270 M232 270 H292" stroke-width="4"/><path d="M262 205 L190 110" stroke-width="4"/>
     <circle cx="285" cy="108" r="16" stroke-width="2.5"/>
     <path d="M360 120 H500 M360 160 H470 M360 200 H500 M360 240 H450 M360 280 H490" stroke-width="3" opacity=".8"/>
     <circle cx="345" cy="120" r="4" stroke-width="3"/><circle cx="345" cy="200" r="4" stroke-width="3"/>`,
  // Generic: orbiting planet
  orbit: () =>
    `<circle cx="320" cy="200" r="70" stroke-width="4"/><ellipse cx="320" cy="200" rx="200" ry="56" stroke-width="2" transform="rotate(-18 320 200)"/>
     <circle cx="505" cy="150" r="10" stroke-width="3"/>`,
  // Portfolio: code brackets + console window
  grid: () =>
    `<rect x="150" y="90" width="340" height="220" rx="16" stroke-width="2.5"/><path d="M150 128 H490" stroke-width="1.5" opacity=".6"/>
     <circle cx="174" cy="109" r="5" stroke-width="2"/><circle cx="194" cy="109" r="5" stroke-width="2"/><circle cx="214" cy="109" r="5" stroke-width="2"/>
     <path d="M250 180 L215 210 L250 240 M390 180 L425 210 L390 240 M340 165 L300 255" stroke-width="5"/>`,
}

export function isPreset(thumbnail: string): thumbnail is CoverPreset {
  return thumbnail in bodies
}

export function coverSvg(preset: CoverPreset, hue: string, uid: string = preset): string {
  const safe = uid.replace(/[^a-zA-Z0-9_-]/g, '')
  return frame(safe, hue, bodies[preset](hue))
}

export function coverDataUrl(preset: CoverPreset, hue: string, uid?: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(coverSvg(preset, hue, uid))}`
}
