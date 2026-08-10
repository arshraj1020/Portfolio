# Portfolio 2.0 — Handoff Brief

**Purpose:** a self-contained snapshot of this project, written to be pasted into
another assistant (ChatGPT or similar) for a second opinion without needing
repository access.

**As of:** end of Phase 1 · repo `github.com/arshraj1020/Portfolio`

---

## 1. What the project is

A personal portfolio for Arsh Raj (final-year B.Tech CSE, AI & ML, VIT Bhopal)
being evolved from a static single-page site into "Arsh OS" — an interactive
full-stack engineering portfolio. Target roles: **backend (Java/Spring Boot)**
and **AI/ML**.

The plan is a 14-phase migration. Phases 0, 0.5, and 1 are done.

## 2. Current stack

| Layer | Choice |
|---|---|
| Build | Vite 5, TypeScript 5.6 (`strict`, `noUnusedLocals`, `noUnusedParameters`) |
| UI | React 18, plain CSS with custom properties (no Tailwind) |
| 3D | three.js 0.169 + @react-three/fiber 8.17, hand-written GLSL |
| Animation | framer-motion 11 |
| Scroll | @studio-freight/lenis |
| Test | Vitest + Testing Library + jsdom (33 tests) |
| Lint | ESLint 9 flat config, no formatting rules |
| Deploy | Vercel, static |
| Backend | **none yet** |

**7 runtime dependencies.** Initial payload ~103 KB gzip, total ~322 KB gzip,
with three.js (~176 KB gz) deferred behind `lazy()`.

## 3. Architecture as it stands

```
main.tsx → App.tsx
   ├── Loader                    fixed overlay, self-dismisses
   ├── Suspense → lazy(Scene)    the entire 3D layer, deferred
   ├── ProgressRail              subscribes to a scroll store
   └── <main id="content">       9 chapters, fixed order, no router
```

Three module-level mutable singletons carry cross-cutting state — `scrollStore`,
`pointer`, `lenisInstance`. The 3D layer reads them inside `useFrame` at 60fps
**without triggering React re-renders**. This is deliberate and is treated as
protected architecture.

New in Phase 1 — the data-access seam:

```
components  →  src/api  →  src/data/content.ts   (today, synchronous)
components  →  src/api  →  Spring Boot REST      (Phase 3)
```

No component imports `data/content.ts` any more. `src/api` exposes
`getProfile()`, `getProjects()`, `getSkills()`, `getSkillGroups()`,
`getExperience()`, `getEducation()`, `getAchievements()`,
`getCertifications()`, `getGitHubProfile()`, plus engineering-journal accessors.
All synchronous today; the async transition is planned for Phase 3, when
loading/error/empty states arrive alongside it.

## 4. Deliberate constraints

These were established by audit and should not be casually overridden:

1. **No fabricated data, anywhere.** Every rendered number must be traceable to
   the résumé or a live API. Fields awaiting an API are typed `null` and render
   an explicit unknown state — never a plausible placeholder.
2. The GLSL shaders, the `scrollStore`/`pointer` pattern, `lazy(Scene)`, the CSS
   token system, and the reduced-motion handling are protected.
3. Runtime dependencies must justify themselves. No state library, no
   data-fetching library so far.
4. Initial bundle must stay near ~100 KB gzip; three.js must stay deferred.
5. One phase at a time: audit → plan → implement → test → review → report.

## 5. Planned target architecture

```
React (Vercel, static)
   │ HTTPS/JSON
Spring Boot 3 (Java 21) — single front door
   ├── /api/projects /api/skills /api/experience
   ├── /api/github/*    cached proxy, token server-side
   ├── /api/leetcode/*  cached proxy
   ├── /api/contact     validation + rate limit
   └── /api/ai/ask      proxies the AI service
   │ JDBC                          │ HTTP
PostgreSQL + Flyway + pgvector ◄── FastAPI (embeddings, retrieval, LLM)
```

Rationale worth challenging:
- Spring Boot proxies all third-party APIs so tokens stay server-side, the
  rate limit is shared rather than per-visitor, and responses can be cached.
- pgvector in the same Postgres instance rather than a dedicated vector DB —
  the corpus is a résumé plus ~5 projects, a few hundred chunks at most.
- AI service in Python because the embedding/retrieval ecosystem is better
  there; Spring Boot stays the only endpoint the browser talks to.

## 6. Remaining phases

2 backend foundation · 3 dynamic portfolio · 4 GitHub integration ·
5 LeetCode · 6 project playground · 7 architecture visualiser ·
8 AI "Ask Arsh" (RAG) · 9 engineering journal UI · 10 recruiter mode ·
11 contact + admin · 12 performance/security · 13 production · 14 QA

## 7. Open questions (unanswered)

1. **Backend hosting and budget.** Spring Boot needs a container host. Free
   tiers cold-start around 30s, which would make the AI assistant feel broken.
2. **LLM provider** for Phase 8.
3. **VakilConnect** — is the repo public? Is it deployed? The résumé shows a
   "Live" link but no URL is available in the repository.
4. **The IIT Mandi internship description.** The résumé describes computer
   vision and robot imitation learning. An earlier version of the site described
   speech enhancement (CNN/RNN/autoencoders, STFT, SNR, PESQ) for the same role.
   Only the résumé version is currently shown.
5. **A claimed co-authored manuscript** "in preparation" appeared on the site but
   not on the résumé. Currently removed pending confirmation.

## 8. Known constraints in the working environment

- The development sandbox has a **Java 11 JRE only** — no `javac`, no Maven, no
  Docker, no PostgreSQL. Spring Boot 3 requires Java 17+. Backend code can be
  written here but **cannot be compiled or tested here**; that has to happen on
  Arsh's machine or in CI.
- No CI pipeline yet. `npm run build && npm run test:run && npm run lint` is
  currently run manually.

## 9. Good questions to ask a reviewer

- Is a Spring Boot backend the right call for a portfolio, versus serverless
  functions that would deploy free alongside the frontend? What does each choice
  actually demonstrate to a hiring manager?
- Is 14 phases the right scope, or do phases 0–5 plus one differentiator already
  make the point?
- Does routing (Phase 1 of the original plan, deferred) risk the persistent
  WebGL context, and what is the cleanest way to keep one canvas alive across
  route changes?
- Is pgvector-in-Postgres defensible at this corpus size, or is even RAG
  overkill versus stuffing a few thousand tokens into the context window?
