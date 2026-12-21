import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, LayoutGroup } from 'framer-motion'
import { Atmosphere } from './components/Atmosphere'
import { Intro } from './components/Intro'
import { Nav, type NavId } from './components/Nav'
import { World } from './components/world/World'
import { Projects, type Filter } from './components/Projects'
import { ProjectDetail } from './components/ProjectDetail'
import { About } from './components/About'
import { QRStudio } from './components/QRStudio'
import { Contact } from './components/Contact'
import { projects } from './data/projects'

const PROJECT_HASH = '#/project/'
const projectFromHash = () => {
  const h = window.location.hash
  return h.startsWith(PROJECT_HASH) ? (projects.find((p) => p.id === decodeURIComponent(h.slice(PROJECT_HASH.length)))?.id ?? null) : null
}

export default function App() {
  // Intro plays once per visit; deep links to a project skip it.
  const [intro, setIntro] = useState(() => !sessionStorage.getItem('lab-intro') && !projectFromHash())
  const [openId, setOpenId] = useState<string | null>(projectFromHash)
  const [filter, setFilter] = useState<Filter>('All')
  const [active, setActive] = useState<NavId>('home')

  const endIntro = useCallback(() => {
    sessionStorage.setItem('lab-intro', '1')
    setIntro(false)
  }, [])

  // Project details live in the URL hash, so the browser Back button returns to the gallery.
  useEffect(() => {
    const on = () => setOpenId(projectFromHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const open = useCallback((id: string) => {
    if (window.location.hash.startsWith(PROJECT_HASH)) history.replaceState(null, '', `${PROJECT_HASH}${id}`)
    else history.pushState({ lab: 'project' }, '', `${PROJECT_HASH}${id}`)
    setOpenId(id)
  }, [])

  const close = useCallback(() => {
    if (history.state?.lab === 'project') history.back()
    else {
      history.replaceState(null, '', '#projects')
      setOpenId(null)
    }
  }, [])

  // Highlight the nav item for the section in view.
  useEffect(() => {
    const ids: [string, NavId][] = [['home', 'home'], ['projects', 'projects'], ['about', 'about'], ['share', 'contact'], ['contact', 'contact']]
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const nav = ids.find(([id]) => id === e.target.id)?.[1]
          if (nav) setActive(nav === 'projects' && filter === 'Experimental' ? 'experiments' : nav)
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    ids.forEach(([id]) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [filter])

  const onNavigate = (id: NavId) => {
    setActive(id)
    if (id === 'experiments') setFilter('Experimental')
    else if (id === 'projects') setFilter('All')
  }

  const current = projects.find((p) => p.id === openId)

  return (
    <LayoutGroup>
      <a href="#projects" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-ink">
        Skip to projects
      </a>
      <Atmosphere />
      <AnimatePresence>{intro && <Intro onDone={endIntro} />}</AnimatePresence>
      <Nav active={active} onNavigate={onNavigate} />
      <main className="relative" aria-hidden={current ? true : undefined}>
        <World ready={!intro} onOpen={open} />
        <Projects filter={filter} setFilter={setFilter} onOpen={open} />
        <About />
        <QRStudio />
        <Contact />
      </main>
      <AnimatePresence>{current && <ProjectDetail key="detail" project={current} onClose={close} onNavigate={open} />}</AnimatePresence>
    </LayoutGroup>
  )
}
