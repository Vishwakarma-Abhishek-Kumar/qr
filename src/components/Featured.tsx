import { motion } from 'framer-motion'
import { ArrowUpRight, Star } from 'lucide-react'
import { projects } from '../data/projects'
import { Cover } from './Cover'

/** Spotlight strip of featured projects. Swipeable on phones, a row on desktop. */
export function Featured({ onOpen }: { onOpen: (id: string) => void }) {
  const featured = projects.filter((p) => p.featured)
  if (!featured.length) return null
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
      className="overflow-hidden"
    >
      <div className="mb-4 flex items-center gap-2 text-sm text-white/70">
        <Star size={14} className="text-amber-300" fill="currentColor" /> Brightest stars
      </div>
      <div className="no-scrollbar -mx-4 mb-14 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3">
        {featured.map((p) => (
          <div
            key={p.id}
            className="group relative flex border border-white/[.08] bg-[#0a0b12] w-[82%] shrink-0 snap-center cursor-pointer items-center gap-4 overflow-hidden rounded-2xl p-3 transition hover:border-white/20 sm:w-[60%] lg:w-auto"
            onClick={() => onOpen(p.id)}
          >
            <div aria-hidden="true" className="absolute -left-10 top-0 h-full w-32 opacity-40 blur-2xl" style={{ background: p.hue }} />
            <Cover thumbnail={p.thumbnail} hue={p.hue} uid={`feat-${p.id}`} alt="" className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10" />
            <div className="relative min-w-0 flex-1">
              <button type="button" className="text-left font-display text-base font-semibold leading-tight after:absolute after:inset-0">
                {p.name}
              </button>
              <p className="mt-1 line-clamp-2 text-xs text-mist">{p.tagline}</p>
            </div>
            <a
              href={p.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              aria-label={`Open ${p.name} live site in a new tab`}
              className="relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink transition group-hover:scale-110"
              style={{ background: p.hue }}
            >
              <ArrowUpRight size={17} strokeWidth={2.4} />
            </a>
          </div>
        ))}
      </div>
    </motion.div>
  )
}
