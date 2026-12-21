import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowUpRight, Keyboard, MousePointerClick, Navigation, Sparkles } from 'lucide-react'
import { projects } from '../../data/projects'
import { site } from '../../data/site'
import { buildSky } from '../../lib/sky'
import { hasWebGL, isCoarsePointer } from '../../lib/webgl'
import { FlatSky } from '../sky/FlatSky'
import { createInput } from './input'

const WorldScene = lazy(() => import('./WorldScene'))
// Start fetching the 3D world immediately; the title is readable while it arrives.
if (typeof window !== 'undefined' && hasWebGL()) void import('./WorldScene')

const ease = [0.2, 0.7, 0.2, 1] as const

/** Thumb joystick for phones. Writes -1..1 into the shared input. */
function Joystick({ input }: { input: ReturnType<typeof createInput> }) {
  const base = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const id = useRef<number | null>(null)
  const move = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    let x = (e.clientX - cx) / (r.width / 2)
    let y = (e.clientY - cy) / (r.height / 2)
    const m = Math.hypot(x, y)
    if (m > 1) {
      x /= m
      y /= m
    }
    input.joy.x = Math.abs(x) < 0.12 ? 0 : x
    input.joy.y = Math.abs(y) < 0.12 ? 0 : y
    input.joy.active = true
    setKnob({ x, y })
  }
  const end = () => {
    id.current = null
    input.joy.active = false
    input.joy.x = input.joy.y = 0
    setKnob({ x: 0, y: 0 })
  }
  return (
    <div
      ref={base}
      role="presentation"
      className="relative h-28 w-28 rounded-full border border-white/15 bg-black/30 backdrop-blur-md"
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        id.current = e.pointerId
        ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={(e) => id.current === e.pointerId && move(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="absolute inset-0 grid place-items-center text-white/20">
        <Navigation size={14} className="-translate-y-8" />
      </div>
      <div
        className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full bg-white/85 shadow-[0_0_24px_rgb(126_224_214/.5)]"
        style={{ transform: `translate(calc(-50% + ${knob.x * 32}px), calc(-50% + ${knob.y * 32}px))` }}
      />
    </div>
  )
}

export function World({ ready, onOpen }: { ready: boolean; onOpen: (id: string) => void }) {
  const webgl = useMemo(() => hasWebGL(), [])
  const mobile = useMemo(() => isCoarsePointer(), [])
  const input = useMemo(createInput, [])
  const exploring = useRef(false)
  const [mode, setMode] = useState<'title' | 'explore'>('title')
  const [near, setNear] = useState(-1)
  const [loaded, setLoaded] = useState(false)
  const [active, setActive] = useState(true)
  const [heading, setHeading] = useState(-1)
  const section = useRef<HTMLElement>(null)

  const start = useCallback(() => {
    exploring.current = true
    input.enabled = true
    setMode('explore')
  }, [input])

  // Render only while visible.
  useEffect(() => {
    const el = section.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.02 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Keyboard driving.
  useEffect(() => {
    const map: Record<string, keyof typeof input.keys> = {
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'boost', ShiftRight: 'boost',
    }
    const blocked = (e: KeyboardEvent) =>
      (e.target instanceof Element && e.target.closest('input,textarea,select')) || document.querySelector('[role=dialog]') || (section.current?.getBoundingClientRect().bottom ?? 0) < 120
    const down = (e: KeyboardEvent) => {
      if (blocked(e)) return
      const k = map[e.code]
      if (k) {
        if (!exploring.current) start()
        input.keys[k] = true
        e.preventDefault()
      } else if ((e.code === 'Enter' || e.code === 'KeyE') && near >= 0 && exploring.current) {
        onOpen(projects[near].id)
      }
    }
    const up = (e: KeyboardEvent) => {
      const k = map[e.code]
      if (k) input.keys[k] = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    const blur = () => Object.keys(input.keys).forEach((k) => (input.keys[k as keyof typeof input.keys] = false))
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [input, start, near, onOpen])

  const goTo = (i: number) => {
    if (!exploring.current) start()
    input.goto = i
    setHeading(i)
  }
  useEffect(() => {
    if (near >= 0) setHeading(-1)
  }, [near])

  const nearP = near >= 0 ? projects[near] : null

  if (!webgl) return <FlatSky stars={buildSky(projects)} ready={ready} onOpen={onOpen} />

  return (
    <section
      id="home"
      ref={section}
      aria-label="The Creative Universe: a tiny planet to explore, with a landmark for each project"
      className="relative z-10 h-[100svh] min-h-[560px] select-none overflow-clip bg-[#0b1a3a]"
      style={{ touchAction: 'pan-y' }}
    >
      <div className={`absolute inset-0 transition-opacity duration-1000 ${loaded ? 'opacity-100' : 'opacity-0'}`}>
        <Suspense fallback={null}>
          <WorldScene projects={projects} input={input} exploring={exploring} active={active} mobile={mobile} onNear={setNear} onReady={() => setLoaded(true)} />
        </Suspense>
      </div>
      {!loaded && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 45% at 50% 80%, rgb(60 198 196 / .18), transparent 70%), #0b1a3a' }} />
      )}

      {/* soft top/bottom shading for legibility */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#0b1a3a]/80 to-transparent" />
      <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#05060b] via-[#05060b]/60 to-transparent transition-all duration-700 ${mode === 'title' ? 'h-64 opacity-100' : 'h-24 opacity-40'}`} />

      {/* TITLE */}
      <AnimatePresence>
        {mode === 'title' && (
          <motion.div
            key="title"
            className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)_+_6.5rem)] text-center sm:pt-[18vh]"
            exit={{ opacity: 0, y: -30, filter: 'blur(8px)', transition: { duration: 0.6, ease } }}
          >
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={ready ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.1, duration: 0.8, ease }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3.5 py-1.5 font-mono text-[10.5px] tracking-[0.22em] text-white/75 backdrop-blur"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#7ee0d6] shadow-[0_0_10px_2px_rgb(126_224_214/.7)]" />
              {site.role.toUpperCase()}
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 24, filter: 'blur(12px)' }}
              animate={ready ? { opacity: 1, y: 0, filter: 'blur(0px)' } : {}}
              transition={{ delay: 0.25, duration: 1.1, ease }}
              className="max-w-4xl font-display text-[clamp(2.4rem,9.5vw,5.8rem)] font-semibold leading-[0.95] tracking-[-0.04em] [text-shadow:0_4px_40px_rgb(11_26_58/.8)]"
            >
              Welcome to My <span className="text-gradient">Creative Universe</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={ready ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.5, duration: 0.9, ease }}
              className="mt-5 max-w-md text-balance text-[clamp(1rem,3.8vw,1.15rem)] leading-relaxed text-white/75 [text-shadow:0_2px_20px_rgb(11_26_58)]"
            >
              {site.heroSubtitle}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {mode === 'title' && (
          <motion.div
            key="cta"
            className="absolute inset-x-0 bottom-[max(2rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-4 px-6"
            initial={{ opacity: 0, y: 20 }}
            animate={ready ? { opacity: 1, y: 0 } : {}}
            exit={{ opacity: 0, y: 20, transition: { duration: 0.4 } }}
            transition={{ delay: 0.7, duration: 0.9, ease }}
          >
            <button
              type="button"
              onClick={start}
              className="group inline-flex items-center gap-2.5 rounded-full bg-white px-7 py-4 text-[15px] font-semibold text-ink shadow-[0_10px_50px_-10px_rgb(60_198_196/.8)] transition-transform hover:scale-[1.03] active:scale-[.97]"
            >
              <Sparkles size={17} />
              Explore My Creations
            </button>
            <p className="flex items-center gap-2 font-mono text-[11px] text-white/55">
              {mobile ? <MousePointerClick size={13} /> : <Keyboard size={13} />}
              {mobile ? 'Land on a little planet · tap to drive' : 'Drive with WASD or arrows · or click anywhere'}
            </p>
            <a href="#projects" className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white">
              Skip to the project list <ArrowDown size={12} />
            </a>
          </motion.div>
        )}
      </AnimatePresence>

      {/* EXPLORE HUD */}
      <AnimatePresence>
        {mode === 'explore' && (
          <motion.div key="hud" className="pointer-events-none absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.6, duration: 0.6 }}>
            {/* destinations */}
            <div className="pointer-events-auto absolute inset-x-0 top-[calc(env(safe-area-inset-top)_+_4.4rem)] px-3 sm:px-6">
              <p className="mb-2 px-1 font-mono text-[10px] tracking-[0.25em] text-white/50">TAKE ME TO</p>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {projects.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => goTo(i)}
                    className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] backdrop-blur-md transition ${
                      near === i ? 'border-white/60 bg-white text-ink' : heading === i ? 'border-white/40 bg-white/15 text-white' : 'border-white/10 bg-black/35 text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ background: p.hue, boxShadow: `0 0 8px ${p.hue}` }} />
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* landed panel */}
            <div className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 ${mobile ? 'flex-row-reverse' : ''}`}>
              {mobile && (
                <div className="pointer-events-auto shrink-0">
                  <Joystick input={input} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <AnimatePresence mode="wait">
                  {nearP ? (
                    <motion.div
                      key={nearP.id}
                      initial={{ opacity: 0, y: 20, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 12 }}
                      transition={{ duration: 0.35, ease }}
                      className={`pointer-events-auto max-w-sm overflow-hidden rounded-2xl ${mobile ? 'mr-auto' : 'ml-auto'} border border-white/15 bg-[#0b1a3a]/90 p-4 backdrop-blur-xl`}
                      style={{ boxShadow: `0 20px 60px -20px ${nearP.hue}` }}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.2em]">
                        <span style={{ color: nearP.hue }}>● YOU'VE ARRIVED</span>
                        <span className="text-white/40">{nearP.category.toUpperCase()}</span>
                      </div>
                      <h2 className="mt-2 font-display text-[22px] font-semibold leading-tight tracking-tight">{nearP.name}</h2>
                      <p className="mt-1 line-clamp-2 text-[13px] text-white/60">{nearP.tagline}</p>
                      <div className="mt-3.5 flex gap-2">
                        <button type="button" onClick={() => onOpen(nearP.id)} className="flex-1 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-ink active:scale-[.98]">
                          Step inside {!mobile && <kbd className="ml-1 rounded border border-ink/20 px-1 font-mono text-[10px] text-ink/50">E</kbd>}
                        </button>
                        <a
                          href={nearP.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink active:scale-[.98]"
                          style={{ background: nearP.hue }}
                        >
                          Launch <ArrowUpRight size={15} strokeWidth={2.4} />
                        </a>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.p
                      key="hint"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className={`w-fit max-w-[15rem] rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2 font-mono text-[10.5px] leading-relaxed text-white/65 backdrop-blur-md sm:max-w-none ${mobile ? 'mr-auto text-left' : 'ml-auto text-right'}`}
                    >
                      {mobile ? 'Joystick to drive · or tap the ground or a landmark' : 'WASD / arrows to drive · Shift to boost · click to auto-drive'}
                      <br />
                      <span className="text-white/45">Park on a glowing pad to open a project</span>
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* accessible list */}
      <ul className="sr-only">
        {projects.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onOpen(p.id)}>
              Open {p.name}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
