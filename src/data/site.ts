/**
 * Site-wide settings. Edit these values to rebrand the lab.
 * SITE_URL comes from VITE_SITE_URL (see .env) so the QR code always
 * points to the production domain, never to localhost.
 */
export const SITE_URL: string =
  (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') ||
  'https://qr.abh-is-hek.workers.dev'

export const site = {
  brand: 'The Creative Lab',
  role: 'Creative Frontend Engineer',
  years: 3,
  heroTitle: 'Welcome to My Creative Universe',
  heroSubtitle: '3+ Years of Turning Ideas Into Digital Experiences',
  qrCaption: 'Scan to Explore My Creative Universe',
  contact: {
    email: 'abhi2k5u@gmail.com',
    linkedin: 'https://www.linkedin.com/in/abhishek-kumar-vishwakarma-586b67143/',
    instagram: 'https://www.instagram.com/console.log_starlord/',
    instagramHandle: '@console.log_starlord',
  },
} as const
