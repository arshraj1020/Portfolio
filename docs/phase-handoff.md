# Portfolio 2.0 — Handoff Brief

**As of:** end of Phase 11 · repo `github.com/arshraj1020/Portfolio`

A self-contained snapshot, written to be pasted into another assistant for a
second opinion without needing repository access.

---

## 1. What the project is

A personal portfolio for Arsh Raj (final-year B.Tech CSE, AI & ML, VIT Bhopal),
evolved from a static single-page site into a full-stack engineering portfolio.
Target roles: **backend (Java/Spring Boot)** and **AI/ML**.

Phases 0, 0.5, 1, 6, 6.5, 7, 8, 9, 10 and 11 are complete.

## 2. Stack

| Layer | Choice |
|---|---|
| Frontend | Vite 5, React 18, TypeScript 5.6 (strict), plain CSS with custom properties |
| 3D | three.js 0.169 + @react-three/fiber 8.17, hand-written GLSL |
| Animation | framer-motion 11 · **Scroll** Lenis |
| Backend | Java 21, Spring Boot 3.3.5, PostgreSQL 16, Flyway |
| Test | Vitest + Testing Library (185) · JUnit 5 + Testcontainers (15 + 17) |
| Deploy | Vercel (frontend). Backend not yet deployed. |

**7 frontend runtime dependencies. Phase 11 added none.**

---

## 3. What changed in Phase 11

The frontend now reads from the Spring Boot API when configured to, instead of
only from local data.

```
components  ->  src/api  ->  [ demo implementation | HTTP client ]  ->  Spring Boot
```

**Files added:** `src/api/resources.ts` (the fork), `src/api/useResource.ts`
(the hook), `src/api/recruiter-types.ts`, `src/components/DataState.tsx` +
`datastate.css`, `src/test/api-mode.test.tsx`.

**Files changed:** `src/api/http.ts` (rewritten with cancellation and a full
error taxonomy), `src/api/recruiter.ts`, `src/api/index.ts`, and the four
migrated components — `Projects`, `EngineeringLog`, `ArchitectureViewer`,
`RecruiterMode`.

**Backend: zero files changed.**

### The one contract mismatch found

`Competency.skills` was `Skill[]` on the frontend and `List<String>` on the
backend. The UI only ever rendered `.name`, so the frontend was carrying
structure neither side used. **Resolved on the frontend** — `skills: string[]`
now matches the wire, and the demo implementation maps its local `Skill`
objects down to names. Changing the backend would have been the larger edit
for a worse wire format.

---

## 4. API contracts in use

Only endpoints that actually exist. Nothing speculative.

| Endpoint | Consumer | Frontend type |
|---|---|---|
| `GET /api/projects` | Projects chapter | `Project[]` |
| `GET /api/engineering` | Engineering log | `EngineeringEntry[]` |
| `GET /api/architecture/{projectId}` | Architecture viewer | `ArchitectureProject` |
| `GET /api/recruiter` | Recruiter mode | `RecruiterSummary` |

`GET /api/projects/{id}`, `GET /api/engineering/{id}`, `?category=` and
`/api/health` are implemented in the client but not yet consumed by a
component — the UI has no view that needs a single record.

`ProjectDto`, `EngineeringEntryDto` and `ArchitectureDto` were verified
field-for-field against their TypeScript counterparts. All three match exactly.

### Scope boundary

Profile, education, experience, skills, achievements, certifications and GitHub
have **no backend endpoint**, so they stay local in both modes. That is scope,
not fallback — inventing endpoints to "complete" the migration would have meant
inventing backend functionality.

---

## 5. Demo vs API behaviour

| | `VITE_DATA_SOURCE=demo` (default) | `VITE_DATA_SOURCE=api` |
|---|---|---|
| Source | local `src/data` | Spring Boot |
| Network | **zero requests** (asserted) | one per migrated domain |
| Backend down | irrelevant | **visible error state, never demo data** |
| Demo data in bundle | loaded on demand | **never downloaded** |

Only the exact string `api` switches. Any other value — including a typo — means
demo, so a misconfiguration can't silently point production at a backend that
isn't there.

**There is no fallback path from api to demo.** A portfolio that quietly serves
stale local data while claiming to be API-backed is worse than one that says it
is broken. The demo branches are behind `await import(...)`, so in API mode the
demo data is not merely unused — it is never fetched.

### Error handling

`ApiRequestError` is the only error type that escapes `http.ts`. Raw fetch
rejections, HTML error pages and JSON parse failures are all normalised into it.
Users see `userMessage`; the error *code* is shown in monospace because it is
our own vocabulary (`NETWORK_ERROR`, `ARCHITECTURE_NOT_FOUND`), never a backend
message, a status line or a stack trace. Covered: loading, success, empty, 400,
404, 500, network failure, timeout (8s), malformed JSON, unconfigured base URL.

### Request hygiene

`useResource` is ~60 lines and replaces a data library. It guarantees one
request per dependency change (not per render), aborts the in-flight request on
dependency change or unmount, and never reports an aborted request as an error —
so a slow earlier response cannot overwrite a newer one.

---

## 6. Results

| Check | Result |
|---|---|
| `tsc -b` | 0 errors |
| `vitest run` | **185 / 185** (was 166; 19 added) |
| `eslint .` | clean |
| `vite build` | ok |
| `mvn clean verify` | **not re-run — no backend file changed** |

### Bundle

| | Phase 9 | Phase 11 | Δ |
|---|---:|---:|---:|
| Initial gzip | 105,969 B | **107,204 B** | **+1,235 B** |
| Total gzip | 345,845 B | 347,745 B | +1,900 B |

A first attempt measured **+9,347 B** because `resources.ts` is reached from the
eager Projects chapter and statically imported the engineering and architecture
datasets — reintroducing the exact regression the Phase 7 manifest split fixed.
Moving the demo branches to dynamic `import()` brought it back to +1.2 KB and
has the side benefit that API mode never downloads demo data at all.

three.js, the playground, the architecture viewer, the engineering log and
recruiter mode all remain lazy (verified against the built chunks).

### Architecture invariants — all proven by grep

- components → `src/data` : **none**
- components → `fetch` : **none**
- components → demo implementation or `http.ts` directly : **none**
- backend DTO type names in components : **none**
- `fetch` appears in exactly one file: `src/api/http.ts`

---

## 7. CORS

**No change needed.** `CorsConfig` already allows the configured frontend
origins for `GET`/`OPTIONS` with `allowCredentials(false)` and no wildcard, and
`PORTFOLIO_FRONTEND_URL` already defaults to `http://localhost:5173`. Verified
by inspection; the backend was deliberately left untouched so the verified
Phase 10 build stands.

---

## 8. Known limitations

1. **API mode has not been run against a live backend.** The tests mock `fetch`;
   the sandbox cannot run Java. Start the backend and set
   `VITE_DATA_SOURCE=api` to exercise it for real.
2. Only four domains are API-backed. The rest have no endpoint.
3. No caching between mounts — reopening the architecture viewer refetches.
   Acceptable for four calls; revisit if the surface grows.
4. `RecruiterMode` refocuses its heading when the request settles. Correct for a
   view transition, but it would steal focus if a user tabbed away during a slow
   load.
5. The engineering log fetches all entries and filters client-side. The backend
   supports `?category=`, unused because the dataset is seven rows.
6. No API integration test against a running server — deliberately, so the
   suite never depends on a developer having started one.

---

## 9. Next recommended phase

**Deploy the backend**, then flip `VITE_DATA_SOURCE=api` in the Vercel
environment. Everything else — GitHub integration, LeetCode, the AI assistant,
the contact form — needs a reachable backend first, and the value of Phase 11 is
unrealised until the API is actually serving the live site.

The pragmatic alternative, if hosting is the blocker: keep demo mode in
production and treat the backend as an interview artefact. It is fully tested
and runs locally; that is already the thing worth discussing.

## 10. Open questions

1. **Backend hosting and budget.** Free tiers cold-start ~30s.
2. **LLM provider** for the AI assistant phase.
3. The Testcontainers `api.version=1.44` pin is a stopgap for Docker 29; remove
   it once Spring Boot supports Testcontainers 2.x.
