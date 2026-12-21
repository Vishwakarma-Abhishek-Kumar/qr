import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { QrCode } from 'lucide-react'
import { site } from '../data/site'

export type NavId = 'home' | 'projects' | 'experiments' | 'about' | 'contact'

const items: { id: NavId; label: string; href: string }[] = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'projects', label: 'Projects', href: '#projects' },
  { id: 'experiments', label: 'Experiments', href: '#projects' },
  { id: 'about', label: 'About', href: '#about' },
  { id: 'contact', label: 'Contact', href: '#contact' },
]

interface Props {
  active: NavId
  onNavigate: (id: NavId) => void
}

export function Nav({ active, onNavigate }: Props) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <nav
        aria-label="Primary"
        className={`flex w-full max-w-5xl items-center justify-center gap-2 sm:justify-between rounded-2xl px-2 py-2 transition-all sm:px-3 duration-500 ${
          scrolled ? 'glass !bg-ink/95 shadow-[0_10px_40px_-10px_rgb(0_0_0/.7)]' : 'border border-transparent'
        }`}
      >
        <a href="#home" onClick={() => onNavigate('home')} className="hidden shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 sm:flex">
          <span className="relative grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-cyan/30 to-violet/40 ring-1 ring-white/15">
            <span className="h-2 w-2 rounded-full bg-cyan shadow-[0_0_12px_2px_rgb(34_211_238/.8)]" />
          </span>
          <span className="hidden font-display text-sm font-semibold tracking-wide sm:block">{site.brand}</span>
        </a>

        <ul className="no-scrollbar flex items-center gap-0.5 overflow-x-auto">
          {items.map((it) => (
            <li key={it.id}>
              <a
                href={it.href}
                onClick={() => onNavigate(it.id)}
                aria-current={active === it.id ? 'page' : undefined}
                className={`relative block whitespace-nowrap rounded-lg px-2 py-1.5 text-[12.5px] transition-colors sm:px-3 sm:text-[13px] ${
                  active === it.id ? 'text-white' : 'text-white/55 hover:text-white'
                }`}
              >
                {active === it.id && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-lg bg-white/10 ring-1 ring-white/10" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
                )}
                {it.label}
              </a>
            </li>
          ))}
        </ul>

        <a
          href="#share"
          onClick={() => onNavigate('contact')}
          aria-label="Share this lab with a QR code"
          className="hidden shrink-0 items-center gap-1.5 rounded-lg bg-white/[.06] px-2.5 py-1.5 text-[13px] text-white/80 ring-1 ring-white/10 transition hover:bg-white/10 md:flex"
        >
          <QrCode size={15} /> Share
        </a>
      </nav>
    </header>
  )
}
