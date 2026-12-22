# The Creative Lab

An explorable night sky of projects. Visitors scan a QR code, land under the
stars, and use their phone as a telescope: centre a star to lock on, warp in to
see the project, launch the live site.

**Stack:** React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion,
Three.js / React Three Fiber / drei, lucide-react, qrcode.

## Edit your projects

Everything lives in **`src/data/projects.ts`**. Add, remove or reorder entries;
the sky, catalogue, counts, filters and details view update on their own.

| Field | Notes |
|---|---|
| `id` | Unique, used in the URL (`#/project/<id>`) |
| `name`, `tagline`, `description` | Shown on the star, card and details view |
| `category` | Drives the filter chips (add new ones to the `Category` type) |
| `thumbnail` | A cover preset (`waves`, `rings`, `slices`, `arena`, `cards`, `menu`, `orbit`, `grid`) or an image path like `/covers/x.webp` in `public/` |
| `liveUrl` | Opens in a new tab |
| `technologies` | Shown on cards; projects sharing two or more are joined by constellation lines |
| `featured`, `year`, `status` (`Live`, `Beta`, `In Progress`) | |
| `hue` | The project's colour and its star's colour |
| `sky` (optional) | `{ az, alt }` in degrees to place the star yourself; otherwise it is placed automatically |

Name, role, contact links and QR caption are in **`src/data/site.ts`**.

## QR code and production URL

The QR code, the copy-link button and share all use `VITE_SITE_URL` from `.env`
(currently `https://qr.abh-is-hek.workers.dev`). If you move to a custom domain,
change it there and rebuild. The QR section exports a branded or plain code as a
2000 px PNG or as an SVG.

## Run and deploy

```bash
npm install
npm run dev        # local development
npm run build      # typecheck + production build into dist/
npm run deploy     # build, then deploy to Cloudflare Workers (wrangler signs you in the first time)
```

`wrangler.jsonc` deploys `dist/` as static assets to the Worker named `qr`, which
serves at `qr.abh-is-hek.workers.dev` on your Cloudflare account.

## How it behaves

- **Phones:** after "Explore My Creations", moving the phone looks around
  (iOS asks for motion permission at that tap, never on load). Without motion,
  swipe sideways; the telescope tilts toward nearby stars by itself.
- **Desktop:** drag (or use the arrow keys) to look around; mouse movement adds a little parallax.
- **No WebGL:** a flat star chart with the same tappable stars.
- **Everyone:** the Star Catalogue below the sky lists every project, with search, category filters and featured picks.
- three.js loads only for the sky, never in the main bundle; the sky stops rendering when it is off screen.

## Licence

Copyright © 2026 Abhishek Kumar. All rights reserved. You are welcome to read
the code, but not to copy, reuse or republish it without written permission.
See [LICENSE](LICENSE).
