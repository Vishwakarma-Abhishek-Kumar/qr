import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, ArrowUpRight, Calendar, Layers } from 'lucide-react'
import { projects, type Project } from '../data/projects'
import { Cover } from './Cover'
import { StatusDot } from './StatusDot'

interface Props {
  project: Project
  onClose: () => void
  onNavigate: (id: string) => void
}

/** Full-screen project experience. The card's cover expands into it via a shared layout. */
export function ProjectDetail({ project: p, onClose, onNavigate }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const idx = projects.findIndex((x) => x.id === p.id)
  const prev = projects[(idx - 1 + projects.length) % projects.length]
  const next = projects[(idx + 1) % projects.length]

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') onNavigate(next.id)
      if (e.key === 'ArrowLeft') onNavigate(prev.id)
    }
    window.addEventListener('keydown', key)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', key)
    }
  }, [onClose, onNavigate, next.id, prev.id])

  return (
    <motion.div
      className="fixed inset-0 z-[80] overflow-y-auto overscroll-contain bg-ink/80 backdrop-blur-xl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-title"
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 opacity-30" style={{ background: `radial-gradient(60% 50% at 50% 0%, ${p.hue}, transparent 70%)` }} />

      <div className="relative mx-auto max-w-4xl px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between bg-gradient-to-b from-ink/90 to-transparent px-4 py-3 sm:-mx-6 sm:px-6">
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="glass inline-flex items-center gap-2 rounded-full py-2 pl-3 pr-4 text-sm text-white/85 transition hover:text-white"
          >
            <ArrowLeft size={16} /> Back to gallery
          </button>
          <span className="font-mono text-xs text-white/40">
            {String(idx + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}
          </span>
        </div>

        <motion.div layoutId={`cover-${p.id}`} className="relative mt-2 aspect-[16/10] overflow-hidden rounded-3xl ring-1 ring-white/10 shadow-[0_40px_120px_-40px_rgb(0_0_0)] sm:aspect-[16/8]">
          <Cover thumbnail={p.thumbnail} hue={p.hue} uid={`detail-${p.id}`} alt={`${p.name} cover art`} className="h-full w-full" />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
          <div className="absolute left-4 top-4 flex gap-2 sm:left-6 sm:top-6">
            <span className="rounded-full bg-black/45 px-3 py-1 font-mono text-[11px] uppercase tracking-wider ring-1 ring-white/10 backdrop-blur">{p.category}</span>
            <StatusDot status={p.status} />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
          className="relative -mt-16 px-1 sm:-mt-20 sm:px-6"
        >
          <h2 id="detail-title" className="font-display text-[clamp(2.2rem,8vw,4.2rem)] font-semibold leading-none tracking-tight">
            {p.name}
          </h2>
          <p className="mt-3 text-lg" style={{ color: p.hue }}>
            {p.tagline}
          </p>

          <div className="mt-8 grid gap-8 md:grid-cols-[1fr_15rem]">
            <div>
              <p className="text-[16px] leading-relaxed text-white/80">{p.description}</p>
              <a
                href={p.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-8 inline-flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-semibold text-ink transition active:scale-[.98] sm:w-auto"
                style={{ background: p.hue, boxShadow: `0 20px 60px -15px ${p.hue}` }}
              >
                Launch live site
                <ArrowUpRight size={19} strokeWidth={2.4} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
              <p className="mt-3 break-all font-mono text-xs text-white/35">{p.liveUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</p>
            </div>

            <dl className="glass space-y-5 self-start rounded-2xl p-5 text-sm">
              <div>
                <dt className="flex items-center gap-1.5 text-white/45"><Calendar size={13} /> Year</dt>
                <dd className="mt-1 font-mono">{p.year}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-white/45"><Layers size={13} /> Built with</dt>
                <dd className="mt-2 flex flex-wrap gap-1.5">
                  {p.technologies.map((t) => (
                    <span key={t} className="rounded-md bg-white/[.06] px-2 py-0.5 font-mono text-[11px] text-white/75 ring-1 ring-white/[.07]">{t}</span>
                  ))}
                </dd>
              </div>
            </dl>
          </div>

          <nav aria-label="More projects" className="mt-14 grid grid-cols-2 gap-3 border-t border-white/10 pt-6">
            <button type="button" onClick={() => onNavigate(prev.id)} className="group rounded-2xl p-3 text-left transition hover:bg-white/5">
              <span className="flex items-center gap-1 text-xs text-white/40"><ArrowLeft size={13} /> Previous</span>
              <span className="mt-1 block truncate font-display text-base">{prev.name}</span>
            </button>
            <button type="button" onClick={() => onNavigate(next.id)} className="group rounded-2xl p-3 text-right transition hover:bg-white/5">
              <span className="flex items-center justify-end gap-1 text-xs text-white/40">Next <ArrowRight size={13} /></span>
              <span className="mt-1 block truncate font-display text-base">{next.name}</span>
            </button>
          </nav>
        </motion.div>
      </div>
    </motion.div>
  )
}
