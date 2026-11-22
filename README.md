# portfolio-v3 — The Gallery

A walkable **3D gallery** of Tony Kang's projects (v3 of the portfolio). Each
project hangs as a lit artwork in a dark room; walk up to one and click to open
its case study on the main portfolio.

Built with **Vite + React + React Three Fiber** (three.js).

## Run

```bash
npm install
npm run dev     # http://localhost:5173
```

Click to enter (pointer lock), **WASD** to move, mouse to look, **click** a piece
to open it, **Esc** to release the cursor.

## Data

Project metadata is read from [`src/projects.json`](src/projects.json), exported
from the portfolio content. Images live in `public/images/projects/`.

> Next step: fetch live from the Payload CMS API (`/api/projects`) instead of the
> bundled JSON, so the gallery updates whenever content is edited in the CMS —
> the same single source of truth the other frontends use.

## Build & deploy

```bash
npm run build   # outputs to dist/
```

Static output — deploys to Vercel/Netlify with zero config.
