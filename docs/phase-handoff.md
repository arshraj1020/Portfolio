# Portfolio 2.0 — Handoff Brief

**As of:** end of Phase 15 · repo `github.com/arshraj1020/Portfolio`

A self-contained snapshot, written to be pasted into another assistant for a
second opinion without needing repository access.

---

## 1. What the project is

A personal portfolio for Arsh Raj (final-year B.Tech CSE, AI & ML, VIT Bhopal),
evolved from a static single-page site into a full-stack engineering portfolio.
Target roles: **backend (Java/Spring Boot)** and **AI/ML**.

Phases 0, 0.5, 1, 6, 6.5, 7, 8, 9, 10, 11, 12 and 13 are complete.
Phase 12 was verified end-to-end against a running backend.

## 2. Stack

| Layer | Choice |
|---|---|
| Frontend | Vite 5, React 18, TypeScript 5.6 (strict), plain CSS with custom properties |
| 3D | three.js 0.169 + @react-three/fiber 8.17, hand-written GLSL |
| Animation | framer-motion 11 · **Scroll** Lenis |
| Backend | Java 21, Spring Boot 3.3.5, PostgreSQL 16, Flyway |
| Test | Vitest + Testing Library (205) · JUnit 5 + Testcontainers (Java: not run in sandbox) |
| Deploy | Vercel (frontend). Backend not yet deployed. |

**7 frontend runtime dependencies. Phases 11 and 12 added none.**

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

## 3.5 What changed in Phase 12 — real GitHub

The GitHub section now shows live data, fetched **by the backend**.

```
browser -> GET /api/github -> GitHubService (15-min cache) -> GitHubClient -> api.github.com
```

**Backend, added:** `github/GitHubProperties`, `GitHubDto`,
`GitHubUnavailableException`, `GitHubClientConfig`, `GitHubClient`,
`GitHubService`, `GitHubController`; `config/ClockConfig`.
**Backend, changed:** `GlobalExceptionHandler` (503/404 mapping),
`application.yml` (`portfolio.github.*`).

**Frontend, added:** `src/api/github.ts` (demo builder), `GitHubSnapshot` types,
`api.github()`, `fetchGitHubSnapshot()`, `src/test/github.test.tsx`.
**Frontend, changed:** `chapters/GitHub.tsx` (now `useResource` + `DataState`),
`components/ContribGrid.tsx` (honest caption), `data/content.ts` (repository
list trimmed), `vite.config.ts` (test env pinned).

### The security position, stated plainly

`GITHUB_TOKEN` is a **backend** environment variable. There is no
`VITE_GITHUB_TOKEN`, because Vite inlines `VITE_`-prefixed variables into the
JS bundle — a token there is a published string, not a secret.

Proven by test, not by assertion in a document:

| Property | Where |
|---|---|
| Token reaches GitHub as `Authorization: Bearer`, and only GitHub | `GitHubClientTest` |
| Token appears in no response body | `GitHubServiceTest`, `GitHubControllerTest` |
| Token appears in no log line, exception message or stack trace | `GitHubTokenSafetyTest` |
| No token, no `Authorization`, no `api.github.com` in any browser source file | `github.test.tsx` |
| `.env.example` contains placeholders only | `github.test.tsx` |
| An absent token is a supported configuration | `GitHubTokenSafetyTest` |
| A GitHub outage does not stop the application starting | `GitHubDegradationIT` |
| Private repos stay filtered on the real served response | `RouteRegistrationIT` |

The token is optional. Every endpoint used is public (60 req/hr) and the cache
makes at most one upstream call per 15 minutes, so the limit is never
approached; a token only raises the ceiling to 5000/hr.

### What is NOT shown, and why

| Removed / absent | Reason |
|---|---|
| Contribution heatmap | GitHub publishes **no public REST endpoint** for it. GraphQL needs auth; the only other source is scraping profile HTML. Both were prohibited, so the grid says it has no data instead of drawing a convincing year. |
| Followers / following | Vanity metrics that previously occupied two of the three headline statistics. |
| Byte-accurate language shares | Needs one request **per repository**. The API counts repositories by *primary* language instead, and the UI captions it "not a percentage of code written". |
| Private repositories and forks | Filtered in the service, so configuring a token can never start publishing private work. |
| Four demo repositories | `cloth-bend-segmentation`, `YOLO-Trajectory-Segmentation`, `legal-platform-frontend`, `Data-Structure-Visualizers` could not be verified against the live account. A curated list is only worth having if every entry is real. |

### The 404 that the green suite did not catch

`GET /api/github` returned the generic `NOT_FOUND` envelope from a running
server while `mvn clean verify` was green. Investigated before changing
anything; the conclusion was that **the code and the build were correct and the
process answering the request was not**:

* `GitHubController.class` is present in `target/classes` and in the fat jar,
  with `@RestController`, `@RequestMapping("/api/github")` and `@GetMapping`
  recorded in the bytecode — structurally identical to `HealthController`.
* No `@Profile` or `@Conditional` anywhere in `src/main/java`, and the package
  sits under the `@SpringBootApplication` scan root.
* `GitHubDegradationIT` performed a real `GET /api/github` in a full
  `@SpringBootTest` context and got **503**, not 404. Its Failsafe report shows
  3/3 passing — so the route *was* registered in the real context.
* The jar finished building at 13:35:51 UTC; the 404 response is stamped
  13:36:25 UTC, 34 seconds later. `mvn clean verify` does not restart an app
  started earlier, and `clean` removes `target/` while that process keeps
  serving the classes it already loaded.

The valid criticism stands regardless: **a green suite did not imply a working
route.** `@WebMvcTest(GitHubController.class)` registers the named controller
directly, so it can never catch a scanning or wiring failure, and the only real
coverage was an inference from a 503. Two things were added:

1. `RouteRegistrationIT` — reads the `RequestMappingHandlerMapping` the real
   application builds, asserts all 8 documented routes are present and that
   `GET /api/github` is bound to `GitHubController#snapshot`, then performs the
   request and asserts a 200 snapshot with no `error` field. Table-driven, so
   the next endpoint cannot silently fail to register either.
2. `StartupRouteLog` — one INFO line listing the mapped API routes at startup,
   so "is this server the build I just made?" is a glance, not an investigation.

No fallback route was added, no existing test was weakened, and the frontend was
not changed.

### Caching decision

One `AtomicReference<Snapshot>` with a TTL. No Caffeine, no `@EnableCaching`,
no Redis, no database table — the cache holds exactly one value for the whole
application, so an abstraction would be more code than the thing it abstracts.
Two requests after expiry can both call GitHub; that is a duplicate request,
not a correctness bug. **A failed refresh does not serve the old snapshot** —
stale data with a fresh timestamp is precisely what this project refuses.

---

## 3.6 What changed in Phase 13 — production readiness

No feature work. Configuration, one security fix, documentation, and the two
tests that protect a production invariant nothing covered before.

**Changed:** `.gitignore` (`*.log`), `application.yml` (`PORT`),
`CorsConfig` (origin validation + startup log), `README.md`.
**Added:** `application-prod.yml`, `docs/deployment.md`, `CorsConfigTest`,
`ProductionConfigTest`.
**Untracked:** `backend/test.log`, `backend/project-it.log`.

### Security finding

Two build logs — 570 KB — were committed. No credentials, but they contain the
developer's `$PATH`, home-directory layout and installed tooling. Root cause:
`.gitignore` had no `*.log` rule and `git add -A` swept them in. Untracked and
ignored. **They remain in git history**; rewriting history is a separate,
deliberate decision.

Everything else came back clean: no secrets in tracked files or in history, no
credential in either `application.yml`, `.env.local` correctly untracked, no
`api.github.com` or token in browser code, no actuator or swagger exposed,
`include-stacktrace`/`include-message` both `never`. Two apparent hits in the
bundle were verified benign — `password` is React DOM's input-type table and
`Authorization` is VakilConnect architecture prose.

### The two silent-misconfiguration failures this closes

Both produce a server that starts cleanly and answers `curl` perfectly:

1. **Database defaulting to `localhost:5432`.** Starts, migrates nothing, fails
   later as a 500.
2. **CORS defaulting to `localhost:5173`.** Every endpoint answers `curl`; the
   deployed site is blocked in the browser with an error that does not name the
   cause.

`application-prod.yml` removes the defaults — `${PORTFOLIO_DB_URL}` with no
fallback stops startup naming the missing property. `CorsConfig` now refuses an
empty or wildcard origin list and logs the resolved origins at startup.
`server.port` reads `PORT` first, which is what managed platforms inject and
health-check.

### Deployment shape

Vercel → one Spring Boot service → managed PostgreSQL. No Dockerfile, no
compose, no orchestration: the build and start commands are ordinary Maven and
Java, so any JVM host takes them, and no provider is named. Runbook in
`docs/deployment.md`.

---

## 3.7 What changed in Phase 14 — real contribution graph and streaks

The one thing GitHub does not publish over REST now comes from its
authenticated **GraphQL** API, via the backend.

**Backend added:** `GitHubGraphQl` (query + response shapes),
`ContributionCalendar` (pure streak arithmetic), `ContributionCalendarTest`.
**Backend changed:** `GitHubClient` (a POST path + `fetchContributionCalendar`),
`GitHubService`, `GitHubDto` (+`contributions`), `application-test.yml`.
**Frontend changed:** `ContribGrid` (real dates, levels, per-day titles),
`GitHub.tsx` (+4 streak stats), types, demo builder, tests.

**No new dependencies.** GraphQL is one POST through the RestClient that
already existed — no GraphQL client library, no second HTTP stack, no second
GitHub client.

### The cost, stated plainly

GraphQL is authenticated-only, so `GITHUB_TOKEN` moved from "optional and
arguably unnecessary" to "optional, but it decides whether the graph appears":

| | No token | Token |
|---|---|---|
| Repositories, languages, counts | ✅ REST | ✅ |
| Calendar, streaks, totals | ❌ honest "unavailable" | ✅ |

`/api/github` never fails for a missing token — the client does not even make
the request, and `contributions` comes back **null**. Null is rendered as
unavailable, never as an empty grid with zero streaks: that would be a
different and untrue claim.

### Five tests were reversed, not deleted

`GitHubControllerTest.omitsTheContributionGraphRatherThanInventingOne`,
`RouteRegistrationIT`'s `doesNotContain("contributions")`, and the frontend's
"publishes no REST endpoint" assertions all encoded the *old* decision. The
guarantee changed; the vigilance did not. Each now asserts the real calendar is
served **and** that it is omitted rather than zeroed when unavailable.

### Two traps this phase had to handle

1. **GraphQL answers HTTP 200 on failure**, putting the problem in `errors`. A
   caller checking only the status reads `data: null` as "this user has no
   contributions" — silent and plausible. Only the error *type* is read;
   messages can echo back account detail and scope names.
2. **A developer with `GITHUB_TOKEN` exported** would have had the integration
   tests make real authenticated calls to github.com. `application-test.yml`
   now pins the token empty for the whole suite — the same class of bug as the
   `.env.local` that silently flipped the frontend suite into API mode.

A rejected token gets its own code, `GITHUB_AUTH_FAILED`, so an expired
credential is not mistaken for a network fault.

---

## 3.8 What changed in Phase 15 — polish, and the gap nobody could see

### Two real defects, both invisible to the test suite

**1. A whole viewport of enforced emptiness between every section.**
`.chapter` carried `min-height: 100vh` and `justify-content: center`, so a
600px chapter on a 1300px screen became 1300px tall with ~350px of dead space
above and below — before its own `--s-7` padding was added on top. That is the
band above the GitHub section in the screenshots: not a margin anywhere, but a
layout rule. Height is now content-driven; the hero and contact, the only two
chapters that genuinely want a full screen, already declared `min-height: 100vh`
themselves. `--s-7` went from `clamp(5rem, 13vh, 9rem)` to
`clamp(3.5rem, 7.5vh, 6.5rem)`, so two chapters' padding is ~13rem at most
instead of 18rem.

Caught while making the change: `.contact` relied on the inherited
`justify-content`, and would have gone top-aligned inside its 100vh box. It now
declares its own.

**2. A GraphQL failure returned 503 for the entire endpoint.** Repositories,
languages and counts vanished because a separate, optional call had failed —
with the REST data already fetched. Now caught in the service, and the cause is
reported as `contributionsStatus`: `OK` / `NO_TOKEN` / `AUTH_FAILED` /
`RATE_LIMITED` / `UNAVAILABLE`. `contributions: null` answered "is there a
calendar?" and nothing else, which is how the UI came to tell a reader with a
working token that a token was needed. Each status now has its own accurate
sentence. A degraded snapshot caches for one minute, not fifteen.

`activeDays` moved from the browser into the DTO, so the figure beside the
graph is computed from the same array the graph renders.

### Cleanup

Deleted from disk: `.DS_Store`, `backend/test.log`, `backend/project-it.log`
(652 KB, already untracked). Ignored, not deleted: five coursework PDFs/DOCX in
the repository root — your files, and the same `git add -A` accident that
committed the logs. The test fixture token was reshaped from `ghp_`+36 chars,
which is GitHub's real PAT format and trips secret scanning on a public repo.

---

## 4. API contracts in use

Only endpoints that actually exist. Nothing speculative.

| Endpoint | Consumer | Frontend type |
|---|---|---|
| `GET /api/projects` | Projects chapter | `Project[]` |
| `GET /api/engineering` | Engineering log | `EngineeringEntry[]` |
| `GET /api/architecture/{projectId}` | Architecture viewer | `ArchitectureProject` |
| `GET /api/recruiter` | Recruiter mode | `RecruiterSummary` |
| `GET /api/github` | GitHub chapter | `GitHubSnapshot` (incl. `contributions`) |

`GET /api/projects/{id}`, `GET /api/engineering/{id}`, `?category=` and
`/api/health` are implemented in the client but not yet consumed by a
component — the UI has no view that needs a single record.

`ProjectDto`, `EngineeringEntryDto` and `ArchitectureDto` were verified
field-for-field against their TypeScript counterparts. All three match exactly.

### Scope boundary

Profile, education, experience, skills, achievements and certifications have
**no backend endpoint**, so they stay local in both modes. That is scope,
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
| `vitest run` | **205 / 205** (was 185; 20 added) |
| `eslint .` | clean |
| `vite build` | ok |
| `mvn clean verify` | **NOT RUN — see section 8.1** |

### Bundle

Measured by building `HEAD` and the working tree with the same command
(`VITE_DATA_SOURCE=demo vite build`) and gzipping every emitted asset, so the
two numbers are directly comparable.

| | Phase 11 (HEAD) | Phase 12 | Δ |
|---|---:|---:|---:|
| Initial gzip | 108,591 B | **108,914 B** | **+323 B** |
| Total gzip | 354,782 B | 355,426 B | +644 B |

A whole live-data integration for +323 B on the critical path, because the demo
GitHub builder sits behind a dynamic `import()` (its own 0.29 KB chunk) and the
chapter itself only gained the loading and error branches.

Worth knowing: an **API-mode** build is 3.0 KB smaller still on the initial
chunk. `getDataSource()` reads `import.meta.env.VITE_DATA_SOURCE`, which Vite
inlines at build time, so `isApi()` folds to a constant and every demo branch —
and every dataset behind it — is eliminated entirely. In API mode the demo data
is not merely unused; it is not in the build.

three.js, the playground, the architecture viewer, the engineering log and
recruiter mode all remain lazy (verified against the emitted chunks).

### Architecture invariants — all proven by grep

- components → `src/data` : **none**
- components → `fetch` : **none**
- components → demo implementation or `http.ts` directly : **none**
- backend DTO type names in components : **none**
- `VITE_GITHUB_TOKEN`, `import.meta.env.*TOKEN`, `api.github.com` in browser
  code : **none** (asserted by test, over every `.ts`/`.tsx` file)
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
2. Five domains are API-backed. The rest have no endpoint.
3. No caching between mounts on the frontend — reopening the architecture
   viewer refetches. Acceptable at this size; revisit if the surface grows.
4. `RecruiterMode` refocuses its heading when the request settles. Correct for a
   view transition, but it would steal focus if a user tabbed away during a slow
   load.
5. The engineering log fetches all entries and filters client-side. The backend
   supports `?category=`, unused because the dataset is seven rows.
6. No frontend integration test against a running server — deliberately, so the
   suite never depends on a developer having started one.
7. The GitHub cache is per-instance. Two backend instances mean two caches and
   two upstream calls per window. Irrelevant at one instance; it would need a
   shared cache before horizontal scaling, not before.
8. Language shares are a count of repositories by primary language. The UI says
   so, but a reader skimming the bar may still read it as "percentage of code".
   The caption is the mitigation; a byte-accurate version is not affordable
   within the rate limit.
9. `GITHUB_USERNAME` defaults to `arshraj1020` in `application.yml`. Convenient,
   and not a secret — but it does mean a misconfigured deployment shows the
   right person's repositories rather than failing loudly.

### 8.1 Java verification — NOT PERFORMED

**Java compilation and runtime verification were not performed in the sandbox.**
The environment has a Java 11 JRE only: no `javac`, no Maven, no Docker, no
PostgreSQL. Nothing added in Phase 12 has been compiled, started or executed.

What was verified by inspection: package declarations match directories, every
cross-package reference has an import, `GitHubDto` matches `GitHubSnapshot`
field for field, and the new error codes are handled in
`GlobalExceptionHandler`.

To confirm the phase, run locally:

```bash
cd backend
mvn clean verify          # unit + Testcontainers integration tests
GITHUB_USERNAME=arshraj1020 mvn spring-boot:run
curl -s localhost:8080/api/github | jq
```

Then, from the repository root, with the backend running:

```bash
VITE_DATA_SOURCE=api VITE_API_BASE_URL=http://localhost:8080 npm run dev
```

Expected: the GitHub section shows real star counts and update dates, a "last
synced" timestamp, and a language bar captioned as a share of repositories.
Stopping the backend and reloading must show a scoped error with a retry — not
the local repository list.

---

## 9. Next recommended phase

**Deploy the backend**, then set `VITE_DATA_SOURCE=api` in the Vercel
environment. The GitHub integration makes this more pressing than it was after
Phase 11: in demo mode the section now deliberately shows fewer numbers than
before, because it will not invent the ones only GitHub can supply. The
integration is only visible once the API is actually serving the live site.

The pragmatic alternative, if hosting is the blocker: keep demo mode in
production and treat the backend as an interview artefact. It runs locally and
is tested; that is already the thing worth discussing.

## 10. Open questions

1. **Backend hosting and budget.** Free tiers cold-start ~30s.
2. **LLM provider** for the AI assistant phase.
3. The Testcontainers `api.version=1.44` pin is a stopgap for Docker 29; remove
   it once Spring Boot supports Testcontainers 2.x.
4. Whether to configure a `GITHUB_TOKEN` at all in production. The cache keeps
   the unauthenticated limit irrelevant, so the honest answer is probably "no
   token", which also removes a credential from the deployment entirely.
