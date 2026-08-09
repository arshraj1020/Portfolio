# Arsh Raj — Portfolio

A cinematic, single-experience portfolio for **Arsh Raj** — AI Engineer, Computer
Vision Researcher, Machine Learning Engineer, and Full-Stack Developer.

Instead of sections, the site moves through **chapters**. A single particle system
runs behind the whole page: it assembles the name *ARSH RAJ* from thousands of
points as you begin to scroll, holds through the story, and dissolves into a single
point of light at the contact chapter.

## Stack

- **React 18 + TypeScript + Vite**
- **Three.js** via **@react-three/fiber** — the particle universe
- **Custom GLSL shaders** — particle morphing, cursor physics, soft sprites
- **Framer Motion** — orchestrated reveals and micro-interactions
- **Lenis** — inertial smooth scrolling
- **react-icons** — iconography

> Note on versions: this project pins React 18 + R3F 8 (rather than React 19 + R3F 9)
> because that pairing installs cleanly and avoids peer-dependency conflicts, so
> `npm install && npm run dev` works on a fresh machine without flags.

## Run locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

## Build

```bash
npm run build      # type-checks, then builds to /dist
npm run preview    # preview the production build
```

## Deploy to Vercel

The repo is Vercel-ready (`vercel.json` included).

1. Push this folder to a GitHub repository.
2. In Vercel: **New Project → Import** the repo.
3. Framework preset: **Vite**. Build command `npm run build`, output `dist`.
4. Deploy. No environment variables are required.

Or from the CLI:

```bash
npm i -g vercel
vercel
```

## Project structure

```
public/                     # optimized portrait photos
src/
  App.tsx                   # mounts scene, hooks, and all chapters in order
  main.tsx                  # entry
  data/content.ts           # SINGLE SOURCE OF TRUTH — all résumé/GitHub data
  hooks/
    useLenis.ts             # smooth scroll
    useScrollProgress.ts    # scroll store shared with the 3D layer
    usePointer.ts           # cursor tracking for particle physics
  three/
    Scene.tsx               # R3F canvas + camera + fog
    ParticleField.tsx       # the continuous particle system
    particleShaders.ts      # custom GLSL (vertex + fragment)
    sampleText.ts           # samples "ARSH RAJ" into 3D point targets
  chapters/                 # each chapter + its scoped CSS
    Opening, Overture, Research, Skills, Projects,
    Experience, GitHub, Achievements, Contact
  components/
    Loader, ProgressRail, Reveal, Counter, ContribGrid
  styles/global.css         # design tokens + reset
```

## Editing content

Everything on the page reads from **`src/data/content.ts`** — experience, projects,
skills, GitHub repos, achievements, links. Change it there and the whole site updates.
No copy is hard-coded inside components.

## Notes

- **60 FPS focus:** device-pixel-ratio is clamped, particle count halves on mobile,
  the scroll store updates the 3D layer without triggering React re-renders, and the
  Three scene is lazy-loaded so first paint stays fast.
- **Accessibility:** `prefers-reduced-motion` disables Lenis and animation; the name
  is present as a real `<h1>` for screen readers and SEO; focus styles are visible.
- **Photos** are converted from HEIC and downscaled for the web.
- **Overlays** (the project case-study modal) are portalled to `<body>` — `#content`
  sets `z-index: 2`, which creates a stacking context that would otherwise trap them.

Built for Arsh Raj · officialarshraj@gmail.com
