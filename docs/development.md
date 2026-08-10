# Development

How to work on this repository **as it exists today**: a static React + TypeScript
+ Vite frontend with a three.js/R3F particle layer. There is no backend, no
database, and no external API integration yet.

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | ≥ 18 (20 LTS recommended) | Vite 5 requires 18+ |
| npm | ≥ 9 | ships with Node 18+ |
| A WebGL2-capable browser | — | the 3D layer will not render without it |

Check:

```bash
node -v && npm -v
```

---

## Install

```bash
npm install
```

Installs 7 runtime and 19 dev dependencies. The runtime tree is deliberately
small — see [portfolio-architecture.md §7](./portfolio-architecture.md) before
adding to it.

---

## Everyday commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with HMR, usually <http://localhost:5173> |
| `npm run build` | `tsc -b` then `vite build` → `dist/`. Type errors fail the build. |
| `npm run preview` | Serves the built `dist/` locally. Use this to verify a production build. |
| `npm test` | Vitest in watch mode |
| `npm run test:run` | Vitest once, for CI or a pre-commit check |
| `npm run test:coverage` | Single run plus a coverage report in `coverage/` |
| `npm run lint` | ESLint over all `.ts`/`.tsx` |

Before pushing, the full check is:

```bash
npm run build && npm run test:run && npm run lint
```

---

## Testing

- **Runner:** Vitest · **Environment:** jsdom · **Assertions:** Testing Library + jest-dom
- Tests live in `src/test/` and match `src/**/*.test.{ts,tsx}`
- Shared jsdom stubs are in `src/test/setup.ts`

jsdom implements neither `matchMedia` nor the observer APIs, and this app needs
all three (Lenis, framer-motion's `whileInView`, and the scroll store's
`ResizeObserver`). `setup.ts` stubs them. `IntersectionObserver` reports
"visible" immediately so that scroll-triggered content renders under test.

To test reduced-motion behaviour:

```ts
import { setReducedMotion } from './setup';

it('renders with reduced motion', () => {
  setReducedMotion(true); // reset automatically after each test
  render(<App />);
});
```

**What is not tested, and why:** WebGL and GLSL cannot run in jsdom, so
`src/three/**` is excluded from coverage and `Scene` is mocked out in component
tests. The 3D layer is verified by the production build and by manual QA (see
the checklist below). Do not write tests that assert shader internals.

---

## Linting

ESLint uses flat config (`eslint.config.js`) with `@eslint/js` recommended,
`typescript-eslint` recommended, and the React Hooks rules.

There are **no stylistic or formatting rules**, and no Prettier. That is
deliberate: reformatting 37 existing files would bury real diffs in noise during
the migration. Keep to the surrounding style.

TypeScript does the heavy lifting — `strict`, `noUnusedLocals`,
`noUnusedParameters`, `noFallthroughCasesInSwitch` are all on and must stay on.

---

## Environment variables

- `.env.example` is the tracked template. `.env` and `.env.*` are gitignored.
- Copy it to get started: `cp .env.example .env.local`
- **Only `VITE_`-prefixed variables reach browser code, and anything that reaches
  browser code is public** — it is embedded in the JS bundle. Never put an API
  key, token, or secret in a `VITE_` variable.
- Nothing is required in demo mode; the frontend makes no network calls at all.
- `VITE_DATA_SOURCE=api` plus `VITE_API_BASE_URL` points the site at the backend.

### The test suite ignores your `.env.local`

`vite.config.ts` pins `VITE_DATA_SOURCE=demo` for the whole test run.

This is not tidiness. Vite loads `.env.local` in test mode too, so setting
`VITE_DATA_SOURCE=api` there to try the backend by hand silently flipped **every
test** into API mode — 88 failures across 11 files, none of them caused by the
code under test. A suite whose result depends on an untracked local file is not
a suite. Tests that need API mode opt in with `vi.stubEnv`.

### Is the running server the one you just built?

The backend logs its mapped routes at startup:

```
Mapped 8 API routes: GET /api/architecture/{projectId}, GET /api/engineering, …
```

If a route you expect is missing from that line, the process is running older
code — `mvn clean verify` does not restart an app you started earlier, and
`clean` deletes `target/` out from under it while it keeps serving the classes
it already loaded. Stop it, rebuild, start again.

### GitHub

There is no `VITE_GITHUB_TOKEN` and there must never be one. GitHub is called
by the backend; the token is a backend environment variable with no `VITE_`
prefix:

```bash
export GITHUB_USERNAME=arshraj1020   # not a secret
export GITHUB_TOKEN=...              # OPTIONAL — raises 60/hr to 5000/hr
```

Without a token everything still works: the endpoints used are public and the
backend caches for 15 minutes, so the unauthenticated limit is never
approached. A frontend test scans every source file to prove no token, no
`Authorization` header and no `api.github.com` call can exist in browser code.

---

## Git workflow

`main` is the deployable branch. Work on a branch, open a PR, keep `main` green.

```bash
git checkout -b phase/<n>-<short-name>   # e.g. phase/1-foundation
# ...work...
npm run build && npm run test:run && npm run lint
git add -A
git commit -m "feat(phase-1): add API client seam"
git push -u origin phase/<n>-<short-name>
```

Conventional-commit prefixes in use: `feat`, `fix`, `chore`, `docs`, `test`,
`refactor`, `perf`.

Never commit: `.env*` (except the example), `dist/`, `coverage/`,
`*.tsbuildinfo`, or model weights such as `yolov8n.pt`. All are gitignored —
if you find yourself using `git add -f`, stop and reconsider.

---

## Project layout

```
src/
  App.tsx              mounts loader, scene, rail, and all 9 chapters
  main.tsx             entry point
  data/content.ts      single source of truth for all portfolio content
  hooks/               useLenis, useScrollProgress, usePointer
  three/               Scene, ParticleField, GLSL shaders, text sampling
  chapters/            one component + one CSS file per chapter
  components/          Loader, ProgressRail, Reveal, Counter, ContribGrid
  styles/global.css    design tokens and reset
  test/                setup + test suites
docs/                  architecture audit and this file
public/                portrait images
```

---

## Manual QA checklist

Automated tests do not cover the 3D layer or real layout. After any change that
touches the scene, scrolling, or the modal, run `npm run preview` and check:

- [ ] 3D particle field renders and assembles the name on scroll
- [ ] Smooth (Lenis) scrolling works
- [ ] Progress rail fills and reaches 100% at the bottom
- [ ] Project card opens the modal; Escape and the close button both dismiss it
- [ ] Background does not scroll while the modal is open
- [ ] Reveal/counter animations still fire
- [ ] With OS "reduce motion" enabled: no smooth scroll, content still readable
- [ ] Mobile viewport (<720px) layout is intact
- [ ] No console errors

---

## Known constraints

- **three.js `0.169` and R3F `8.x` are pinned deliberately.** That pairing
  installs without peer-dependency conflicts; React 19 + R3F 9 does not. Do not
  bump during the migration.
- **`Scene` is lazy-loaded on purpose.** It keeps three.js (~176 KB gzip) off
  the critical path. Importing it eagerly roughly triples the initial payload.
