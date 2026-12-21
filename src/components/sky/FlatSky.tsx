import { motion } from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import { site } from '../../data/site'
import type { SkyStar } from '../../lib/sky'

/** Fallback without WebGL: a flat star chart with the same title and tappable project stars. */
export function FlatSky({ stars, ready, onOpen }: { stars: SkyStar[]; ready: boolean; onOpen: (id: string) => void }) {
  const azs = stars.map((s) => s.az)
  const alts = stars.map((s) => s.alt)
  const [minAz, maxAz] = [Math.min(...azs) - 15, Math.max(...azs) + 15]
  const [minAlt, maxAlt] = [Math.min(...alts) - 10, Math.max(...alts) + 10]
  const pos = (s: SkyStar) => ({ left: `${8 + ((s.az - minAz) / (maxAz - minAz || 1)) * 84}%`, top: `${12 + (1 - (s.alt - minAlt) / (maxAlt - minAlt || 1)) * 70}%` })

  return (
    <section id="home" aria-label="The Creative Universe" className="relative z-10 flex min-h-[100svh] flex-col overflow-hidden bg-[#03040a] px-5 pb-10 pt-28">
      <div aria-hidden="true" className="absolute inset-0 opacity-70" style={{ backgroundImage: 'radial-gradient(1px 1px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 60%, #cfe8ff, transparent), radial-gradient(1.5px 1.5px at 40% 80%, #fff, transparent), radial-gradient(1px 1px at 85% 20%, #fff, transparent), radial-gradient(1px 1px at 10% 70%, #ddd, transparent)', backgroundSize: '220px 220px' }} />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 20 }} transition={{ duration: 1 }} className="relative text-center">
        <h1 className="mx-auto max-w-4xl font-display text-[clamp(2.4rem,9vw,5.6rem)] font-semibold leading-[0.95] tracking-[-0.04em]">
          Welcome to My <span className="text-gradient">Creative Universe</span>
        </h1>
        <p className="mx-auto mt-5 max-w-md text-white/65">{site.heroSubtitle}</p>
      </motion.div>
      <div className="relative mx-auto mt-8 h-[46svh] w-full max-w-4xl">
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full">
          {stars.slice(1).map((s, i) => {
            const a = pos(stars[i])
            const b = pos(s)
            return <line key={s.project.id} x1={a.left} y1={a.top} x2={b.left} y2={b.top} stroke="#a5f3fc" strokeOpacity=".18" />
          })}
        </svg>
        {stars.map((s) => (
          <button key={s.project.id} type="button" onClick={() => onOpen(s.project.id)} className="group absolute -translate-x-1/2 -translate-y-1/2 text-center" style={pos(s)}>
            <span className="mx-auto block h-3 w-3 rounded-full transition-transform group-hover:scale-150" style={{ background: s.project.hue, boxShadow: `0 0 18px 4px ${s.project.hue}` }} />
            <span className="mt-2 block whitespace-nowrap font-display text-[13px] text-white/80">{s.project.name}</span>
          </button>
        ))}
      </div>
      <a href="#projects" className="relative mx-auto mt-auto flex items-center gap-2 text-sm text-white/50">
        Browse the catalogue <ArrowDown size={14} />
      </a>
    </section>
  )
}
