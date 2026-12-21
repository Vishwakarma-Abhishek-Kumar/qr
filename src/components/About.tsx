import { motion } from 'framer-motion'
import { Atom, Box, Brain, Code2, MousePointerClick, Rocket, Zap } from 'lucide-react'
import { site } from '../data/site'

const skills = [
  { icon: Code2, title: 'Creative Frontend', text: 'Interfaces with personality and polish.' },
  { icon: Atom, title: 'React & Next.js', text: 'Scalable, typed, production-grade apps.' },
  { icon: MousePointerClick, title: 'Interactive UI/UX', text: 'Motion and micro-interactions that mean something.' },
  { icon: Box, title: '3D Web', text: 'WebGL, Three.js and spatial interfaces.' },
  { icon: Brain, title: 'AI-Powered Apps', text: 'Products that think alongside their users.' },
  { icon: Zap, title: 'Rapid Prototyping', text: 'Vibe coding ideas into working demos, fast.' },
]

const fade = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.06, duration: 0.6, ease: [0.2, 0.7, 0.2, 1] as const } }),
}

export function About() {
  return (
    <section id="about" className="relative z-10 mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6">
      <div className="grid items-start gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: '-80px' }}>
          <motion.p variants={fade} custom={0} className="eyebrow">About the maker</motion.p>
          <motion.h2 variants={fade} custom={1} className="mt-4 font-display text-[clamp(2.1rem,6.5vw,3.8rem)] font-semibold leading-[1.02] tracking-tight">
            Creative by Nature.
            <br />
            <span className="text-gradient">Engineer by Passion.</span>
          </motion.h2>
          <motion.p variants={fade} custom={2} className="mt-6 max-w-lg text-[17px] leading-relaxed text-white/75">
            I build digital experiences that combine engineering, creativity, aesthetics and functionality: products that work beautifully and feel like something.
          </motion.p>

          <motion.div variants={fade} custom={3} className="mt-10 flex items-end gap-6">
            <div className="relative">
              <span className="font-display text-[clamp(4.5rem,16vw,7.5rem)] font-semibold leading-none tracking-tighter text-gradient">{site.years}+</span>
            </div>
            <div className="pb-3 text-sm leading-snug text-mist">
              years crafting
              <br />
              interfaces for the web
              <span className="mt-2 flex items-center gap-1.5 font-mono text-xs text-cyan">
                <Rocket size={12} /> {site.role}
              </span>
            </div>
          </motion.div>
        </motion.div>

        <ul className="grid grid-cols-2 gap-3 sm:gap-4">
          {skills.map(({ icon: Icon, title, text }, i) => (
            <motion.li
              key={title}
              variants={fade}
              custom={i}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-40px' }}
              className="glass group relative overflow-hidden rounded-2xl p-4 sm:p-5"
            >
              <div aria-hidden="true" className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-violet/20 blur-2xl transition-opacity group-hover:opacity-100 sm:opacity-60" />
              <Icon size={20} className="relative text-cyan" strokeWidth={1.8} />
              <h3 className="relative mt-3 font-display text-[15px] font-semibold leading-tight">{title}</h3>
              <p className="relative mt-1.5 text-[12.5px] leading-snug text-mist">{text}</p>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}
