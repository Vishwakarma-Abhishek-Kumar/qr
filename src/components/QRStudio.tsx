import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Copy, Download, Frame, Share2, Square } from 'lucide-react'
import { SITE_URL, site } from '../data/site'
import { useNearView } from '../hooks/useInView'

type Lib = typeof import('../lib/qr')

/** The QR section: branded, printable QR that points at the production URL. */
export function QRStudio() {
  const [ref, near] = useNearView<HTMLElement>('400px')
  const [lib, setLib] = useState<Lib | null>(null)
  const [framed, setFramed] = useState(true)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator

  useEffect(() => {
    if (near && !lib) import('../lib/qr').then(setLib)
  }, [near, lib])

  const art = lib?.brandedQrSvg(SITE_URL, { brand: site.brand, caption: site.qrCaption, role: site.role, framed })
  const dims = framed ? { w: 2000, h: 2560 } : { w: 2048, h: 2048 }
  const fileBase = `creative-lab-qr${framed ? '' : '-plain'}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SITE_URL)
    } catch {
      const t = document.createElement('textarea')
      t.value = SITE_URL
      document.body.appendChild(t)
      t.select()
      document.execCommand('copy')
      t.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const savePng = async () => {
    if (!lib || !art) return
    setBusy(true)
    try {
      lib.download(await lib.svgToPngBlob(art.svg, dims.w, dims.h), `${fileBase}.png`)
    } finally {
      setBusy(false)
    }
  }
  const saveSvg = () => art && lib?.download(new Blob([art.svg], { type: 'image/svg+xml' }), `${fileBase}.svg`)
  const share = () => navigator.share?.({ title: site.brand, text: site.qrCaption, url: SITE_URL }).catch(() => {})

  return (
    <section id="share" ref={ref} className="relative z-10 mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6">
      <div className="glass relative overflow-hidden rounded-[32px] p-6 sm:p-10 lg:p-14">
        <div aria-hidden="true" className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-cyan/15 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-24 -right-10 h-80 w-80 rounded-full bg-violet/20 blur-3xl" />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_minmax(0,380px)] lg:gap-16">
          <div>
            <p className="eyebrow">Share the universe</p>
            <h2 className="mt-4 font-display text-[clamp(2rem,6vw,3.4rem)] font-semibold leading-[1.02] tracking-tight">
              {site.qrCaption.replace('Universe', '')}
              <span className="text-gradient">Universe</span>
            </h2>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-mist">
              One code, the whole lab. Print it on business cards, resumes and posters, or drop it into a story. High error correction and a clean quiet zone keep it scannable even when small.
            </p>

            <div className="mt-8 flex max-w-md items-center gap-2 rounded-2xl bg-black/30 p-1.5 ring-1 ring-white/10">
              <span className="min-w-0 flex-1 truncate px-3 font-mono text-[13px] text-white/80">{SITE_URL.replace(/^https?:\/\//, '')}</span>
              <button type="button" onClick={copy} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-ink transition active:scale-95" aria-live="polite">
                {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={savePng} disabled={!art || busy} className="inline-flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 text-sm ring-1 ring-white/10 transition hover:bg-white/[.12] disabled:opacity-40">
                <Download size={15} /> {busy ? 'Rendering…' : 'PNG'}
              </button>
              <button type="button" onClick={saveSvg} disabled={!art} className="inline-flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 text-sm ring-1 ring-white/10 transition hover:bg-white/[.12] disabled:opacity-40">
                <Download size={15} /> SVG
              </button>
              {canShare && (
                <button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-xl bg-white/[.07] px-4 py-2.5 text-sm ring-1 ring-white/10 transition hover:bg-white/[.12]">
                  <Share2 size={15} /> Share
                </button>
              )}
              <div className="ml-auto flex rounded-xl bg-black/30 p-1 ring-1 ring-white/10 sm:ml-0" role="group" aria-label="QR style">
                {([
                  [true, 'Branded', Frame],
                  [false, 'Plain', Square],
                ] as const).map(([v, label, Icon]) => (
                  <button key={label} type="button" aria-pressed={framed === v} onClick={() => setFramed(v)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${framed === v ? 'bg-white/12 text-white' : 'text-white/50'}`}>
                    <Icon size={13} /> {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-4 font-mono text-[11px] text-white/35">PNG exports at {dims.w}×{dims.h}px, ready for print. SVG scales to any size.</p>
          </div>

          <motion.div
            initial={{ opacity: 0, rotateY: -25, y: 30 }}
            whileInView={{ opacity: 1, rotateY: 0, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.2, 0.7, 0.2, 1] }}
            style={{ transformPerspective: 1200 }}
            className="mx-auto w-full max-w-[340px]"
          >
            <div className="relative">
              <div aria-hidden="true" className="absolute -inset-4 rounded-[40px] bg-gradient-to-br from-cyan/30 via-electric/20 to-violet/40 blur-2xl" />
              <div className={`relative overflow-hidden rounded-[28px] shadow-2xl ${framed ? 'aspect-[1000/1280]' : 'aspect-square bg-white'}`}>
                {art ? (
                  <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" role="img" aria-label={`QR code linking to ${SITE_URL}`} dangerouslySetInnerHTML={{ __html: art.svg }} />
                ) : (
                  <div className="h-full w-full animate-pulse bg-white/5" />
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
