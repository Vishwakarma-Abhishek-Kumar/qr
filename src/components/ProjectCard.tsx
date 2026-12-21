import { memo, useRef } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import type { Project } from '../data/projects'
import { Cover } from './Cover'
import { StatusDot } from './StatusDot'

interface Props {
  project: Project
  index: number
  designation: string
  onOpen: (id: string) => void
}

/**
 * A catalogue entry. Mouse: tilts toward the cursor and its star glows.
 * Touch: presses in. Tap opens the details; the arrow opens the live site.
 */
export const ProjectCard = memo(function ProjectCard({ project: p, index, designation, onOpen }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const sx = useSpring(px, { stiffness: 200, damping: 22 })
  const sy = useSpring(py, { stiffness: 200, damping: 22 })
  const rotateY = useTransform(sx, [0, 1], [-7, 7])
  const rotateX = useTransform(sy, [0, 1], [6, -6])

  const track = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    px.set((e.clientX - r.left) / r.width)
    py.set((e.clientY - r.top) / r.height)
  }
  const reset = () => {
    px.set(0.5)
    py.set(0.5)
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      viewport={{ once: true, margin: '-30px' }}
      transition={{ duration: 0.6, delay: (index % 3) * 0.07, ease: [0.2, 0.7, 0.2, 1] }}
      className="group list-none"
      style={{ perspective: 1000 }}
    >
      <motion.div
        ref={ref}
        onPointerMove={track}
        onPointerLeave={reset}
        onClick={() => onOpen(p.id)}
        whileTap={{ scale: 0.985 }}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative cursor-pointer overflow-hidden rounded-[20px] border border-white/[.08] bg-[#0a0b12] transition-colors duration-300 hover:border-white/20"
      >
        <motion.div layoutId={`cover-${p.id}`} className="relative aspect-[16/10] overflow-hidden">
          <Cover thumbnail={p.thumbnail} hue={p.hue} uid={`card-${p.id}`} alt={`${p.name} cover art`} className="h-full w-full transition-transform duration-700 group-hover:scale-[1.05]" />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#0a0b12] to-transparent" />
          <div className="absolute inset-x-3 top-3 flex items-center justify-between">
            <span className="font-mono text-[10px] tracking-[0.2em] text-white/70">{designation}</span>
            <StatusDot status={p.status} />
          </div>
        </motion.div>

        <div className="relative -mt-8 px-5 pb-5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.hue, boxShadow: `0 0 10px 2px ${p.hue}` }} />
            <span style={{ color: p.hue }}>{p.category}</span>
            {p.featured && <span className="text-white/40">· Featured</span>}
            <span className="ml-auto text-white/35">{p.year}</span>
          </div>
          <h3 className="mt-3 font-display text-[22px] font-semibold leading-tight tracking-tight">{p.name}</h3>
          <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-white/55">{p.tagline}</p>
          <div className="mt-5 flex items-end justify-between gap-3">
            <ul className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10.5px] text-white/40" aria-label="Technologies">
              {p.technologies.slice(0, 3).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <button type="button" aria-label={`Explore ${p.name}`} className="sr-only">
              Explore {p.name}
            </button>
            <a
              href={p.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              aria-label={`Open ${p.name} live site in a new tab`}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 text-white transition group-hover:border-transparent group-hover:text-ink"
              style={{ ['--h' as string]: p.hue }}
            >
              <span className="absolute h-10 w-10 scale-0 rounded-full bg-[var(--h)] transition-transform duration-300 group-hover:scale-100" />
              <ArrowUpRight size={18} strokeWidth={2.2} className="relative" />
            </a>
          </div>
        </div>
      </motion.div>
    </motion.li>
  )
})
