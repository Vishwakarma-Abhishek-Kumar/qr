import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { site } from '../data/site'

/**
 * Opening sequence: the brand assembles out of the dark, a light line sweeps,
 * then the curtain opens onto the universe. ~2s, tap to skip.
 */
export function Intro({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2100)
    const key = (e: KeyboardEvent) => (e.key === 'Escape' || e.key === 'Enter') && onDone()
    window.addEventListener('keydown', key)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', key)
    }
  }, [onDone])

  const letters = site.brand.toUpperCase().split('')

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ink cursor-pointer"
      onClick={onDone}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.08, filter: 'blur(12px)' }}
      transition={{ duration: 0.9, ease: [0.7, 0, 0.2, 1] }}
      role="presentation"
    >
      <motion.div
        aria-hidden="true"
        className="absolute h-[60vmin] w-[60vmin] rounded-full"
        style={{ background: 'radial-gradient(circle, rgb(34 211 238 / .22), rgb(139 92 246 / .12) 45%, transparent 70%)' }}
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 1, 1.4], opacity: [0, 1, 0.6] }}
        transition={{ duration: 2.2, ease: 'easeOut' }}
      />
      <p className="eyebrow relative mb-5 opacity-70">Preparing for landing</p>
      <h1 className="relative flex flex-wrap justify-center px-6 font-display text-[clamp(1.6rem,7vw,3.6rem)] font-semibold tracking-[0.18em]" aria-label={site.brand}>
        {letters.map((ch, i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ delay: 0.15 + i * 0.045, duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
            className={ch === ' ' ? 'w-[0.5em]' : ''}
          >
            {ch}
          </motion.span>
        ))}
      </h1>
      <div className="relative mt-7 h-px w-48 overflow-hidden bg-white/10">
        <motion.div
          className="h-full bg-gradient-to-r from-transparent via-cyan to-violet"
          initial={{ x: '-100%' }}
          animate={{ x: '0%' }}
          transition={{ delay: 0.3, duration: 1.7, ease: [0.6, 0, 0.2, 1] }}
        />
      </div>
      <p className="absolute bottom-[max(2rem,env(safe-area-inset-bottom))] font-mono text-[11px] tracking-widest text-white/35">TAP TO SKIP</p>
    </motion.div>
  )
}
