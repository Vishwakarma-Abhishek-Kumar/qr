import { useDeferredValue, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, X } from 'lucide-react'
import { categories, projects, type Category } from '../data/projects'
import { ProjectCard } from './ProjectCard'
import { Featured } from './Featured'

export type Filter = 'All' | Category

interface Props {
  filter: Filter
  setFilter: (f: Filter) => void
  onOpen: (id: string) => void
}

/** The star catalogue: every project as a searchable, filterable list. */
export function Projects({ filter, setFilter, onOpen }: Props) {
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query.trim().toLowerCase())

  const list = useMemo(
    () =>
      projects
        .map((p, i) => ({ p, i }))
        .filter(
          ({ p }) =>
            (filter === 'All' || p.category === filter) &&
            (!q || p.name.toLowerCase().includes(q) || p.tagline.toLowerCase().includes(q) || p.technologies.some((t) => t.toLowerCase().includes(q))),
        ),
    [filter, q],
  )
  const browsing = filter === 'All' && !q

  return (
    <section id="projects" className="relative z-10 mx-auto max-w-6xl scroll-mt-20 px-4 pb-28 pt-24 sm:px-6">
      <div className="mb-10 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="eyebrow">Project catalogue</p>
          <h2 className="mt-3 font-display text-[clamp(2.2rem,7vw,4rem)] font-semibold leading-[0.95] tracking-[-0.03em]">
            <span className="tabular-nums text-gradient">{String(list.length).padStart(2, '0')}</span> creations,
            <br className="hidden sm:block" /> charted.
          </h2>
        </div>
        <p className="max-w-xs text-sm leading-relaxed text-white/55">Every landmark on the planet, in one list. Tap a card to step inside; the arrow opens the live site.</p>
      </div>

      <div className="sticky top-[calc(env(safe-area-inset-top)_+_4.5rem)] z-30 -mx-2 mb-10 flex flex-col gap-2 rounded-2xl border border-white/[.06] bg-[#07080d]/85 p-2 backdrop-blur-xl lg:flex-row lg:items-center lg:gap-3">
        <label className="relative flex flex-1 items-center rounded-xl bg-white/[.05] ring-1 ring-white/10 lg:max-w-xs">
          <Search size={16} className="pointer-events-none absolute left-3.5 text-white/40" />
          <span className="sr-only">Search projects</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects or tech…"
            className="w-full bg-transparent py-2 pl-10 pr-9 text-[16px] text-white placeholder:text-white/35 focus:outline-none"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 rounded-md p-1 text-white/50 hover:text-white">
              <X size={15} />
            </button>
          )}
        </label>
        <div className="no-scrollbar flex gap-1 overflow-x-auto" role="tablist" aria-label="Filter by category">
          {categories.map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={filter === c}
              type="button"
              onClick={() => setFilter(c)}
              className={`relative whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] transition ${filter === c ? 'text-ink' : 'text-white/60 hover:text-white'}`}
            >
              {filter === c && <motion.span layoutId="cat-pill" className="absolute inset-0 -z-10 rounded-lg bg-white" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              {c}
              <span className={`ml-1.5 font-mono text-[10px] ${filter === c ? 'text-ink/55' : 'text-white/30'}`}>
                {c === 'All' ? projects.length : projects.filter((p) => p.category === c).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence initial={false}>{browsing && <Featured onOpen={onOpen} />}</AnimatePresence>

      {list.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-3xl border border-white/10 px-6 py-16 text-center">
          <p className="font-display text-xl">Nothing out here matches.</p>
          <p className="mt-2 text-sm text-white/55">Try another search or category.</p>
          <button type="button" onClick={() => { setQuery(''); setFilter('All') }} className="mt-6 rounded-full bg-white px-5 py-2 text-sm font-semibold text-ink">
            Show everything
          </button>
        </motion.div>
      ) : (
        <motion.ul layout className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence>
            {list.map(({ p, i }, k) => (
              <ProjectCard key={p.id} project={p} index={k} designation={`LAB-${String(i + 1).padStart(2, '0')}`} onOpen={onOpen} />
            ))}
          </AnimatePresence>
        </motion.ul>
      )}
    </section>
  )
}
