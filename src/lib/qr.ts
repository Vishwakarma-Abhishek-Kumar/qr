import QRCode from 'qrcode'

/**
 * Branded, print-ready QR artwork. The code itself is dark-on-white with a
 * proper quiet zone and high error correction so it scans reliably at
 * business-card size; the brand lives in the frame around it.
 */

export interface QrArt {
  svg: string
  modules: number
}

const FRAME = { w: 1000, h: 1280, qr: 760, pad: 120, qrTop: 230 }

function qrPath(url: string) {
  const q = QRCode.create(url, { errorCorrectionLevel: 'H' })
  const n = q.modules.size
  let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules.get(x, y)) d += `M${x} ${y}h1v1h-1z`
  return { d, n }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function brandedQrSvg(url: string, opts: { brand: string; caption: string; role: string; framed: boolean }): QrArt {
  const { d, n } = qrPath(url)
  const quiet = 4
  if (!opts.framed) {
    const size = n + quiet * 2
    return {
      modules: n,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="1024" height="1024" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#ffffff"/><path transform="translate(${quiet} ${quiet})" fill="#07070b" d="${d}"/></svg>`,
    }
  }
  const { w, h, qr, qrTop } = FRAME
  const tile = qr + 80
  const tileX = (w - tile) / 2
  const scale = qr / (n + quiet * 2)
  const display = url.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs>
<linearGradient id="qb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset=".5" stop-color="#3b82f6"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient>
<radialGradient id="qg" cx="50%" cy="0%" r="90%"><stop offset="0" stop-color="#1e1b4b"/><stop offset=".6" stop-color="#0d0d16"/><stop offset="1" stop-color="#07070b"/></radialGradient>
</defs>
<rect width="${w}" height="${h}" rx="64" fill="url(#qg)"/>
<rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="58" fill="none" stroke="url(#qb)" stroke-width="4" opacity=".9"/>
<rect x="${w / 2 - 60}" y="66" width="120" height="4" rx="2" fill="url(#qb)"/>
<text x="${w / 2}" y="128" text-anchor="middle" font-family="Space Grotesk, Inter, Arial, sans-serif" font-size="38" font-weight="600" letter-spacing="6" fill="#ffffff">${esc(opts.brand.toUpperCase())}</text>
<text x="${w / 2}" y="172" text-anchor="middle" font-family="JetBrains Mono, Menlo, monospace" font-size="22" letter-spacing="5" fill="#a5f3fc" opacity=".8">${esc(opts.role.toUpperCase())}</text>
<rect x="${tileX}" y="${qrTop}" width="${tile}" height="${tile}" rx="40" fill="#ffffff"/>
<g transform="translate(${tileX + 40} ${qrTop + 40}) scale(${scale})" shape-rendering="crispEdges"><path transform="translate(${quiet} ${quiet})" fill="#07070b" d="${d}"/></g>
<text x="${w / 2}" y="${qrTop + tile + 96}" text-anchor="middle" font-family="Space Grotesk, Inter, Arial, sans-serif" font-size="46" font-weight="600" fill="#ffffff">${esc(opts.caption)}</text>
<text x="${w / 2}" y="${qrTop + tile + 150}" text-anchor="middle" font-family="JetBrains Mono, Menlo, monospace" font-size="26" fill="#a1a1b5">${esc(display)}</text>
</svg>`
  return { svg, modules: n }
}

export function svgToPngBlob(svg: string, width: number, height: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = width
      c.height = height
      const g = c.getContext('2d')!
      g.imageSmoothingEnabled = false
      g.drawImage(img, 0, 0, width, height)
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
    }
    img.onerror = () => reject(new Error('Could not render QR'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
