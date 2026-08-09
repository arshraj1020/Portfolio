# Portfolio 2.0 — Architecture Audit (Phase 0)

**Date:** 2026-08-09
**Scope:** Audit only. No features implemented. No architectural changes made.
**Repo:** `arsh-portfolio` (frontend only, 1,946 LOC across 37 source files)

---

## 1. Current Architecture

### 1.1 What this project is today

A **single-page, single-route, fully static** React site. There is no router, no
backend, no API client, no environment configuration, and no network I/O of any
kind. Verified:

```
grep -rn "fetch(|axios|import.meta.env|process.env" src/   → 0 matches
grep -rn "react-router|createContext|useReducer|zustand"  src/   → 0 matches
```

Every byte rendered comes from one hardcoded TypeScript module,
`src/data/content.ts`.

### 1.2 Stack (as installed)

| Layer | Technology | Version |
|---|---|---|
| Build | Vite | 5.4.x |
| Language | TypeScript 5.6 (`strict`, `noUnusedLocals`, `noUnusedParameters`) | — |
| UI | React | 18.3 |
| 3D | three.js + @react-three/fiber | 0.169 / 8.17 |
| Animation | framer-motion | 11.11 |
| Scroll | @studio-freight/lenis | 1.0.42 |
| Icons | react-icons | 5.x |
| Deploy | Vercel (`vercel.json`) | — |

**7 runtime dependencies, 6 dev dependencies.** This is a genuinely lean tree —
62 top-level packages installed. Worth protecting.

### 1.3 Rendering / composition model

```
main.tsx
  └── <StrictMode>
       └── App.tsx
            ├── <Loader/>                     fixed overlay, self-dismisses at 1.6s
            ├── <Suspense><Scene/></Suspense>  lazy() — the entire 3D layer
            ├── <ProgressRail/>                fixed right-edge scroll indicator
            └── <main id="content">            z-index: 2
                 ├── Opening       ─┐
                 ├── Overture       │
                 ├── Research       │  9 "chapters", rendered
                 ├── Skills         │  unconditionally, in a
                 ├── Projects       │  fixed vertical order.
                 ├── Experience     │  No routing, no lazy
                 ├── GitHub         │  boundaries between them.
                 ├── Achievements   │
                 └── Contact       ─┘
```

Each chapter is a `<section class="chapter">` with a co-located CSS file
(`chapters/Projects.tsx` + `chapters/projects.css`). Styling is **plain CSS with
CSS custom properties** defined in `styles/global.css` — no Tailwind, no CSS-in-JS,
no preprocessor. The token set (`--void`, `--signal`, `--bone`, `--mono`, …) is
coherent and well-chosen.

### 1.4 State management

There is no state library. State lives in three places:

1. **Module-level mutable singletons** (the interesting choice):
   - `hooks/useScrollProgress.ts` → `scrollStore`, a hand-rolled external store
     (`progress`, `velocity`, `subscribe()`) updated in a rAF-throttled scroll handler.
   - `hooks/usePointer.ts` → `pointer` object `{x, y, tx, ty}`, mutated directly.
   - `hooks/useLenis.ts` → `lenisInstance`, exposed via `getLenis()`.
2. **Local `useState`** inside components (modal open index, counter value, loader done).
3. **Static imports** from `data/content.ts`.

**This is a deliberately good pattern and should be preserved.** The 3D layer reads
`scrollStore.progress` and `pointer` inside `useFrame` at 60fps *without* triggering a
single React re-render. Replacing it with Context or Redux would be a regression.

### 1.5 The 3D system

One `<Canvas>` containing exactly one `<points>` object — ~6,500 particles
(3,250 on <720px viewports), driven by a custom GLSL shader pair.

```
sampleText('ARSH RAJ')  → renders text to a 2D canvas, reads pixels,
                          samples them into Float32Array target positions
sphereField()           → fibonacci sphere      (start state)
scatterField()          → galaxy plane          (end state)
        ↓
BufferGeometry with 4 attributes: position, aName, aScatter, aSeed
        ↓
ShaderMaterial (particleShaders.ts)
   vertex:   mix(sphere → aName → aScatter) via uMorphA/uMorphB
             + ambient drift + cursor repulsion + point sizing
   fragment: radial soft sprite, additive blending, discard outside r>0.5
        ↓
useFrame: reads scrollStore.progress each frame, eases uniforms toward targets,
          moves the camera (parallax + dolly 7.5→6.2)
```

Scroll progress choreographs the whole page:
`0–4%` reveal · `3–15%` assemble name · `15–82%` hold · `82–100%` dissolve.

**Assessment: this is the strongest asset in the repo.** It is genuinely custom
(hand-written GLSL, not a copied shader), performant (one draw call, zero React
re-renders per frame), and it is the thing that makes the site memorable. It is
also cleanly isolated behind `lazy()`, so it costs nothing on first paint.

### 1.6 Build & deployment

- `npm run build` = `tsc -b && vite build`
- Manual chunks: `three`, `r3f`, `motion`
- `vercel.json`: build `npm run build`, output `dist`, catch-all rewrite to `/`
- Output → Vercel static hosting. No serverless functions, no API routes.

**Baseline bundle (measured this session):**

| Chunk | Raw | Gzip | When loaded |
|---|---:|---:|---|
| `index` (app) | 180 KB | 57 KB | initial |
| `motion` (framer) | 123 KB | 41 KB | initial |
| `index.css` | 17 KB | 4 KB | initial |
| **initial total** | **320 KB** | **~102 KB** | |
| `three` | 683 KB | 176 KB | deferred |
| `r3f` | 130 KB | 42 KB | deferred |
| `Scene` | 6 KB | 3 KB | deferred |
| **deferred total** | **819 KB** | **~220 KB** | on `lazy()` resolve |
| **grand total** | **1.14 MB** | **321 KB** | |

**~102 KB gzip initial payload is good** and the three.js cost is correctly
deferred. Preserve this property — it is easy to accidentally destroy in Phase 1
by importing the Scene eagerly from a router.

---

## 2. Existing Features

| Chapter | What it does | Data source |
|---|---|---|
| Opening | Particle-assembled name, tagline, scroll cue | `profile` |
| Overture | Bio, role list, portrait | `profile` |
| Research | 5-stage pipeline diagram (CSS grid, not 3D) | hardcoded in component |
| Skills | 19 skills grouped into 6 categories, each with a "does" verb | `skills` |
| Projects | 3 cards → modal case study (problem/approach/highlights/stack) | `projects` |
| Experience | 2 roles, timeline rail | `experience` |
| GitHub | Avatar, 3 stat counters, contribution heatmap, language bar, 8 repo cards | `github` (**static**) |
| Achievements | 4 animated counters, education, certifications | `achievements`, `education`, `certifications` |
| Contact | `mailto:` link + social links | `profile.socials` |

Supporting components: `Reveal` (scroll-in wrapper, honours reduced-motion),
`Counter` (eased count-up on view), `ContribGrid`, `ProgressRail`, `Loader`.

Accessibility is better than typical: 21 landmark/aria attributes, a visually
hidden `<h1>`, `prefers-reduced-motion` handled in three places (Lenis disabled,
framer variants swapped, global CSS override), visible `:focus-visible` styles.

---

## 3. Existing Problems

### 3.1 Blocking — must be resolved before Phase 1

**P0-1 · There is no version control.** `git rev-parse` fails; there is no `.git`
directory. A 14-phase refactor with no ability to diff, branch, or roll back is
the single largest risk in this project. Nothing else should start until
`git init` + an initial commit exists.

**P0-2 · There are no tests and no test runner.** No Vitest, no Playwright, no
ESLint config. `tsc` is currently the *only* automated check. Phases 2–8 add a
backend, an AI service, and three external API integrations; shipping those
without a test harness is not viable.

### 3.2 Data integrity — directly conflicts with the "no fake data" rule

The brief says *"Do NOT hardcode fake statistics"* and *"Do not fabricate data."*
The current site does both, in five places:

| Location | Issue |
|---|---|
| `content.ts:194-196` | `followers: 2, following: 3, repoCount: 15` — comment admits these are *"reconstructed from screenshots"* |
| `content.ts:198-202` | Language shares `42/24/20/8/6 %` — invented percentages |
| `content.ts:205-212` | `updated: 'today'`, `'5 days ago'`, `'3 weeks ago'` — **hardcoded relative dates that are permanently wrong.** A visitor today is told a repo was updated "today" |
| `ContribGrid.tsx` | The entire year-long contribution heatmap is a **seeded LCG**, labelled to screen readers as *"A year of GitHub contributions, consistently active"* |
| `content.ts:100-112` | Claims a *"Co-author on a research manuscript… in preparation for publication"* — not present on the résumé; unverifiable |

Phases 4 and 5 exist precisely to fix rows 1–4. Row 5 needs your confirmation.

### 3.3 Narrative mismatch — the highest-impact finding

**The website and the résumé describe two different engineers.**

| | Résumé leads with | Site leads with |
|---|---|---|
| Identity | Java / Spring Boot backend engineer | Computer-vision researcher |
| Project 1 | **VakilConnect** (Spring Boot, JWT, Docker, MySQL) | Robot Imitation Learning |
| Project 2 | **AI Traffic Incident Analysis** (YOLOv8, PyTorch) | Multiple Disease Prediction |
| Project 3 | — | Workshop Booking (FOSSEE) |

**VakilConnect does not exist in `projects[]` at all.** It appears exactly once, as
a one-line entry in the GitHub repo list. The flagship project of this entire
Portfolio 2.0 brief — the one that gets a Playground (Phase 6) and an Architecture
Viewer (Phase 7) — is currently invisible on the site.

Similarly, the skills list omits nearly every backend technology on the résumé:
**Spring Boot, REST APIs, JWT, JDBC, Swagger, Docker, CI/CD, Maven, Postman,
Microservices, PyTorch**. `skills` does contain `"Spring Boot"` and a hedged
`"Docker-ready workflow"` — the résumé says Docker outright.

If you target backend roles, this is worth more than any of the 14 phases.

Two experience bullets for Mojingo (*"Improved usability through intuitive
layouts and accessibility enhancements"*, *"Aligned design decisions with product
goals"*) do not appear on the résumé either. Flagging, not removing.

### 3.4 Structural blockers for Portfolio 2.0

| # | Blocker | Consequence |
|---|---|---|
| S-1 | No router | "Clicking a 3D object opens a real view" is impossible; no deep links, no `/projects/vakilconnect`, browser back button does nothing |
| S-2 | No API client / no `import.meta.env` | Every integration (GitHub, LeetCode, AI, contact) has nowhere to live |
| S-3 | No error boundary | One throw inside any chapter blanks the entire page — including the 3D scene |
| S-4 | No loading/error/empty primitives | Each of Phases 4/5/6/8 would reinvent them |
| S-5 | `data/content.ts` is imported directly by 8 components | Swapping to an API in Phase 3 means touching all 8 unless a data-access seam is introduced first |
| S-6 | Scroll position is the only navigation state | A modal, a router view, and the scroll choreography will fight each other |

### 3.5 Technical debt (non-blocking)

- `yolov8n.pt` — a **6.3 MB YOLO model weight** sits in the repo root. Now gitignored; it should not be committed or deployed.
- `dist/` and two `.tsbuildinfo` files are present as untracked build artifacts.
- `README.md` documents the project accurately but will drift the moment a backend exists.
- `vercel.json`'s catch-all rewrite `/(.*)` → `/` is currently a no-op (Vercel checks the filesystem first) but becomes load-bearing the moment a router is added — it is the thing that will make deep links work.
- `profile.phone` is defined in `content.ts` and rendered nowhere (dead data — and a decision for you: publishing a personal phone number is optional).
- The `Research` chapter's 5-stage pipeline is hardcoded inside the component rather than in `content.ts`, breaking the "single source of truth" claim in the README.

### 3.6 Performance concerns (current state is healthy — these are watch items)

- **three.js is 55% of total bytes.** It is correctly deferred. Any Phase-1 router that imports `Scene` eagerly will move 176 KB gzip onto the critical path.
- **`ContribGrid` renders 364 DOM nodes** for a decorative heatmap. Acceptable now (one IntersectionObserver, parent-staggered variants); do not let Phase 4 regress this to one observer per cell.
- **`ProgressRail` re-renders on every scroll frame** by design (it subscribes to `scrollStore`). It is 11 nodes, so this is fine — but it is the one component that must never grow.
- **Particle count is fixed at mount.** `mobile` is derived from `size.width < 720`; crossing that breakpoint rebuilds the geometry. There is no FPS-adaptive quality tier.
- **No image optimisation pipeline.** 824 KB of JPEGs, served as-is, no WebP/AVIF, no responsive `srcset`.

---

## 4. Recommended Architecture

### 4.1 Guiding constraint

Every phase in this brief adds surface area. The current repo's best qualities are
**a 102 KB initial payload, 7 dependencies, and zero re-renders per animation
frame.** The target architecture is chosen to add capability without spending
those three assets.

### 4.2 Target system

```
┌─────────────────────────────────────────────────────────┐
│  React 18 + TS + Vite          (Vercel, static)         │
│  ├── router (3D scene persists across route changes)    │
│  ├── api/ client  ── typed, one fetch wrapper           │
│  └── R3F scene    ── UNCHANGED, promoted to nav layer   │
└───────────────────────────┬─────────────────────────────┘
                            │ HTTPS / JSON
┌───────────────────────────▼─────────────────────────────┐
│  Spring Boot 3 (Java 21)                                │
│  ├── /api/health                                        │
│  ├── /api/projects  /api/skills  /api/experience        │
│  ├── /api/github/*      ← cached proxy, token server-side│
│  ├── /api/leetcode/*    ← cached proxy                  │
│  ├── /api/contact       ← validation + rate limit        │
│  ├── /api/demo/vakilconnect/*   ← Phase 6 playground     │
│  └── /api/ai/ask        ← thin proxy to AI service       │
│      Spring Security · Bean Validation · @ControllerAdvice│
└──────────┬──────────────────────────┬───────────────────┘
           │ JDBC                     │ HTTP
┌──────────▼───────────┐   ┌──────────▼────────────────────┐
│ PostgreSQL + Flyway  │   │ FastAPI (Python)              │
│ + pgvector           │◄──┤ embeddings · retrieval · LLM  │
└──────────────────────┘   └───────────────────────────────┘
```

### 4.3 Key decisions and their rationale

**Keep the R3F scene exactly as it is; change only what it *means*.**
Today scroll drives the scene. In 2.0 the scene should also emit navigation
events. That is an additive change to `ParticleField`/`Scene` — a small set of
raycast targets — not a rewrite. The shader, the morph pipeline, and the
scrollStore stay untouched.

**Router: `react-router-dom` v6, with the Canvas mounted *above* the router outlet.**
This is the one new frontend dependency I would add in Phase 1, and it must be
added carefully: `<Scene/>` renders as a sibling of `<Routes>`, not inside a
route, so the WebGL context is created once and survives navigation. Getting this
wrong means a context re-init (and a visible flash) on every route change.

**Data seam before data migration.** Introduce `src/api/` returning the *same
shapes* `content.ts` exports today, backed initially by the local module. Phase 3
then swaps the implementation without touching the 8 consuming components. This
turns S-5 from a 8-file change into a 1-file change.

**Spring Boot proxies every third-party API.** GitHub and LeetCode calls must not
originate in the browser: it leaks tokens, burns the 60 req/hr unauthenticated
rate limit per *visitor*, and gives no caching. A server-side proxy with a short
TTL cache solves all three and is itself a talking point in an interview.

**Contact and AI are the only endpoints that strictly need persistence + secrets.**
Everything else can degrade to static. Design each integration so the site still
renders if the backend is down — the brief requires this, and it is also what
keeps the Vercel deployment resilient.

**AI service in Python/FastAPI, not Java.** The embedding + retrieval ecosystem is
materially better there, and the brief permits it. Spring Boot stays the single
front door (`/api/ai/ask` proxies to it), so the browser never talks to the AI
service directly — that is where rate limiting and prompt-injection filtering go.

**pgvector inside the same PostgreSQL instance**, not a separate vector DB. The
corpus here is a résumé, ~6 projects, and some engineering notes — on the order of
a few hundred chunks. A dedicated vector database would be overengineering, and
pgvector is the more defensible interview answer at this scale.

### 4.4 What I would add to the brief

- **`git init` as a hard prerequisite** (see P0-1).
- **A test harness in Phase 1**, not Phase 14: Vitest + Testing Library for the
  frontend, JUnit 5 + Testcontainers for the backend.
- **An `Engineering Journal` seed from real history.** The brief says "do not
  invent fake bugs." The 17 real bugs fixed in this repo earlier today — the R3F
  inline-style override that made the 3D scene invisible, the `#content` stacking
  context that trapped the modal, the `i % 0` NaN, the `manualChunks` dead-code
  inclusion — are genuine, specific, and exactly the material Phase 9 needs.
  They should be captured now, while the reasoning is fresh.

---

## 5. Phase-by-Phase Plan (deltas from your brief)

Your ordering is sound. I would make four adjustments:

| Phase | Change | Why |
|---|---|---|
| **0.5 (new)** | `git init`, first commit, `.env.example`, Vitest + ESLint | No rollback path otherwise (P0-1, P0-2) |
| **1** | Add the `src/api/` seam *and* fix the VakilConnect content gap | The gap is a 30-minute content edit with more career impact than any phase |
| **4 → 3.5** | Move GitHub integration earlier | It deletes the largest block of fabricated data (§3.2) |
| **9 → 1.5** | Start the Engineering Journal as a data file early | Capture decisions as they happen, not reconstructed 13 phases later |

Phases 2, 6, 7, 8, 10–14 stay as written.

---

## 6. Risks

| Risk | Severity | Mitigation |
|---|---|---|
| No VCS during a 14-phase refactor | **Critical** | `git init` before Phase 1. Non-negotiable. |
| Router breaks the persistent WebGL context | High | Canvas mounts as a sibling of `<Routes>`; verify context is created once |
| Eager `Scene` import moves 176 KB gzip to critical path | High | Assert initial-chunk budget in CI; keep `lazy()` |
| Backend hosting cost/cold starts (Spring Boot ≠ free like Vercel) | High | Decide hosting before Phase 2; a cold-starting free tier makes the AI feature feel broken |
| Scope: 14 phases, 3 services, 2 languages | High | Phases 0–5 already produce a genuinely strong portfolio; 6–8 are the differentiators; 9–14 are polish |
| LeetCode has no official public API | Medium | Phase 5 must use the unofficial GraphQL endpoint behind a server cache with a documented fallback — never fabricated numbers |
| LLM API cost / abuse on a public endpoint | Medium | Server-side rate limit + token cap + no streaming of system prompt |
| Frontend and backend content diverge | Medium | Backend becomes the single source of truth in Phase 3; `content.ts` becomes seed data only |
| Three.js `r169` + R3F v8 pinning | Low | Documented in README as deliberate; do not bump during this work |

---

## 7. What Should NOT Be Changed

Explicitly protected. Any proposal to alter these should be challenged.

1. **The GLSL shaders** (`particleShaders.ts`) — hand-written, correct, and the site's signature.
2. **The `scrollStore` / `pointer` external-store pattern** — the reason the scene runs at 60fps with zero React re-renders. Do not migrate to Context/Redux/zustand.
3. **`lazy()` on `Scene`** — the only reason initial payload is 102 KB and not 320 KB.
4. **The CSS custom-property token system** in `global.css` — coherent, complete, and not worth replacing with Tailwind.
5. **Co-located chapter CSS** — small, readable, zero build cost.
6. **`prefers-reduced-motion` handling** in `useLenis`, `Reveal`, `Counter`, and `global.css` — already correct in all four places.
7. **The 7-dependency runtime tree** — every addition should have to justify itself.
8. **`tsconfig` strictness** (`strict`, `noUnusedLocals`, `noUnusedParameters`) — keep, and mirror it in the backend.
9. **The Projects modal's portal + focus + scroll-lock behaviour** — correct as of today's fixes; it is the template for every future overlay.

---

## Appendix A — Baseline (for regression comparison)

```
tsc -b                  0 errors
vite build              450 modules, ~2.0s
initial payload         ~102 KB gzip
total payload           ~321 KB gzip
runtime dependencies    7
source files            37  (1,946 LOC)
tests                   0
routes                  1
API endpoints           0
```

## Appendix B — Open questions for Arsh

1. **Backend hosting + budget** — Spring Boot needs a container host. Free tiers cold-start (~30s), which will make "Ask Arsh" feel broken. What is acceptable?
2. **LLM provider** — Anthropic / OpenAI / a hosted open model? Affects the AI service design and running cost.
3. **The manuscript claim** (§3.2, row 5) — is the co-authored paper accurate and citable? If yes it is a genuine differentiator and should be *more* prominent; if not it must come out.
4. **VakilConnect status** — is it deployed anywhere, and is the repo public? Phase 6's playground design depends on this.
5. **Real GitHub/LeetCode numbers** — Phase 4/5 will surface them live. Anything you would rather not display?
