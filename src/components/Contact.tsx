import { motion } from 'framer-motion'
import { ArrowUpRight, Mail } from 'lucide-react'
import { site } from '../data/site'
import { InstagramIcon, LinkedInIcon } from './Icons'

const links = [
  { label: 'Email', value: site.contact.email, href: `mailto:${site.contact.email}`, Icon: Mail, external: false },
  { label: 'LinkedIn', value: 'Abhishek Kumar Vishwakarma', href: site.contact.linkedin, Icon: LinkedInIcon, external: true },
  { label: 'Instagram', value: site.contact.instagramHandle, href: site.contact.instagram, Icon: InstagramIcon, external: true },
]

export function Contact() {
  return (
    <section id="contact" className="relative z-10 mx-auto max-w-6xl scroll-mt-20 px-4 pb-16 pt-8 sm:px-6">
      <div className="text-center">
        <p className="eyebrow">Contact</p>
        <h2 className="mx-auto mt-4 max-w-3xl font-display text-[clamp(2.1rem,7vw,4.4rem)] font-semibold leading-[1.02] tracking-tight">
          Have an idea worth <span className="text-gradient">building?</span>
        </h2>
        <p className="mx-auto mt-5 max-w-md text-mist">Collaborations, products, experiments. If it should feel unforgettable, let's talk.</p>
      </div>

      <ul className="mx-auto mt-12 grid max-w-4xl gap-3 sm:grid-cols-3">
        {links.map(({ label, value, href, Icon, external }, i) => (
          <motion.li key={label} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08, duration: 0.6 }}>
            <a
              href={href}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="glass group flex items-center gap-4 rounded-2xl p-4 transition hover:-translate-y-1 hover:bg-white/[.08]"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan/25 to-violet/30 ring-1 ring-white/10">
                <Icon width={19} height={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-white/45">{label}</span>
                <span className="block truncate text-sm font-medium">{value}</span>
              </span>
              <ArrowUpRight size={17} className="shrink-0 text-white/35 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
            </a>
          </motion.li>
        ))}
      </ul>

      <footer className="mt-24 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/35 sm:flex-row">
        <span>© {new Date().getFullYear()} {site.brand} · {site.role}</span>
        <span className="font-mono">Built with React, Three.js & a lot of curiosity.</span>
      </footer>
    </section>
  )
}
