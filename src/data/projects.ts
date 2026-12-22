/**
 * ─────────────────────────────────────────────────────────────
 *  PROJECT DATA — the only file you need to edit to add,
 *  remove or update a project. Order here = order in the lab.
 * ─────────────────────────────────────────────────────────────
 *
 *  thumbnail: either
 *    - a cover preset name (see src/components/Cover.tsx):
 *      'waves' | 'rings' | 'slices' | 'arena' | 'cards' | 'menu' | 'orbit' | 'grid'
 *    - or a path / URL to an image, e.g. '/covers/dhun.webp'
 *  hue: the project's accent colour (any CSS colour) and its star colour.
 *  sky (optional): where the project's star sits in the sky, in degrees.
 *    az = left/right (-180..180, 0 = straight ahead), alt = up/down (-30..60).
 *    Leave it out and the lab places the star automatically.
 */

export type Category =
  | 'Web App'
  | 'Experimental'
  | 'Brand Site'
  | 'Interactive'
  | 'Portfolio'

export type ProjectStatus = 'Live' | 'Beta' | 'In Progress'

export interface Project {
  id: string
  name: string
  tagline: string
  description: string
  category: Category
  thumbnail: string
  liveUrl: string
  technologies: string[]
  featured: boolean
  year: number
  status: ProjectStatus
  hue: string
  sky?: { az: number; alt: number }
}

export const projects: Project[] = [
  {
    id: 'dhun',
    name: 'Dhun',
    tagline: 'Choose your vibe. Tune the dial.',
    description:
      'An immersive, retro-radio music experience. Spin a 3D cover-flow reel across twelve mood "stations" from 88.5 to 109.0 FM, from Sufi Mehfil to Truck Safar, or tune in your own YouTube playlist.',
    category: 'Experimental',
    thumbnail: 'waves',
    liveUrl: 'https://dhun.abh-is-hek.workers.dev/',
    technologies: ['React', 'CSS 3D', 'YouTube Embed', 'Motion'],
    featured: true,
    year: 2026,
    status: 'Live',
    hue: '#a78bfa',
  },
  {
    id: 'cardverse',
    name: 'CardVerse',
    tagline: 'Learn the game. Master every move.',
    description:
      'An interactive card-game academy. Rules, moves and strategy are taught through tactile, animated cards, so you learn by playing rather than reading.',
    category: 'Experimental',
    thumbnail: 'cards',
    liveUrl: 'https://cardverse.abh-is-hek.workers.dev/',
    technologies: ['React', 'TypeScript', 'CSS 3D', 'Motion'],
    featured: true,
    year: 2026,
    status: 'Live',
    hue: '#22d3ee',
  },
  {
    id: 'stadium',
    name: 'Stadium Seat Booking',
    tagline: 'Know the view before you go.',
    description:
      'A stadium seat-booking experience built around the view. Explore the stands, preview what each section sees, then pick your seat with confidence.',
    category: 'Web App',
    thumbnail: 'arena',
    liveUrl: 'https://stadium.abh-is-hek.workers.dev/',
    technologies: ['React', 'TypeScript', 'SVG', 'Tailwind CSS'],
    featured: true,
    year: 2026,
    status: 'Live',
    hue: '#38bdf8',
  },
  {
    id: 'digital-menu',
    name: 'Digital Menu Chooser',
    tagline: 'NeuraProof — helping bars tell their story.',
    description:
      'A digital drinks-menu chooser for bars. Guests read the menu, understand what is in each drink and get guided recommendations, turning a long list into a confident pick.',
    category: 'Web App',
    thumbnail: 'menu',
    liveUrl: 'https://neuraproof-redesign.abh-is-hek.workers.dev/',
    technologies: ['React', 'TypeScript', 'Tailwind CSS', 'Motion'],
    featured: false,
    year: 2026,
    status: 'Live',
    hue: '#2dd4bf',
  },
  {
    id: 'pizza',
    name: 'Pizza',
    tagline: 'Load it up. No extra charge.',
    description:
      'A 3D pizza builder for Ellenboro Kwik Mart. Pick a crust, pile on up to ten toppings and watch the pizza and its calories change as you go, then call ahead to pick it up hot.',
    category: 'Brand Site',
    thumbnail: 'slices',
    liveUrl: 'https://menu.abh-is-hek.workers.dev/',
    technologies: ['React', 'Three.js', 'Framer Motion'],
    featured: false,
    year: 2026,
    status: 'Live',
    hue: '#fb923c',
  },
  {
    id: 'wedding',
    name: 'Wedding Invitation',
    tagline: 'An invitation that unfolds like a story.',
    description:
      'A cinematic digital wedding invitation. Scroll-told chapters, elegant typography and gentle motion replace the paper card, with every detail one tap away.',
    category: 'Interactive',
    thumbnail: 'rings',
    liveUrl: 'https://wedding-invitation.abh-is-hek.workers.dev/',
    technologies: ['React', 'Motion', 'Responsive Design'],
    featured: false,
    year: 2026,
    status: 'Live',
    hue: '#f472b6',
  },
  {
    id: 'portfolio',
    name: 'Portfolio',
    tagline: 'Where the lab began.',
    description:
      'My frontend developer portfolio: work, skills and story in one place. The earlier home base this lab grew out of.',
    category: 'Portfolio',
    thumbnail: 'grid',
    liveUrl: 'https://console-log-abhishek.netlify.app/',
    technologies: ['React', 'JavaScript', 'CSS'],
    featured: false,
    year: 2024,
    status: 'Live',
    hue: '#818cf8',
  },
]

export const categories: ('All' | Category)[] = [
  'All',
  ...Array.from(new Set(projects.map((p) => p.category))),
]
