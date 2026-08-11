# Backend Architecture

**Status:** foundation. Written, not yet compiled or run — see [Verification](#verification).

---

## Why Spring Boot

The portfolio targets backend roles, and the strongest evidence for a backend
engineer is a backend they can be asked about. Serverless functions would have
deployed alongside the frontend for free and with no cold-start problem, which
is genuinely the cheaper engineering choice — but they would demonstrate
TypeScript, which the frontend already demonstrates. Spring Boot is chosen for
what it evidences, and that trade is deliberate rather than accidental.

It is also the stack VakilConnect uses, so the two projects reinforce each
other rather than splitting attention.

## Why PostgreSQL

Only one thing is stored today, but the roadmap is database-shaped: cached
GitHub and LeetCode responses with a TTL, contact messages, and eventually
embeddings for the AI assistant. `pgvector` lives in PostgreSQL, so choosing it
now avoids introducing a second datastore later for the sake of the assistant.

## Why a modular monolith

The whole API is five read-only endpoints plus, later, a cached proxy, an inbox
and an assistant. Splitting that into services would add deployment units,
network hops and partial-failure modes without removing any coupling — the
modules share one data model and one release cadence. Packages are organised so
that extraction stays possible if any of them ever earns it.

---

## Data strategy — what is in the database, and what is not

This is the decision worth defending, and the honest answer is **not
everything**.

| Content | Where | Why |
|---|---|---|
| **Projects** | PostgreSQL | The record other things join onto. The GitHub integration will attach live repository data per project; the AI assistant will retrieve against it. It also has real structure — ordered stacks, ordered highlights — that a normalised schema models well. |
| **Engineering log** | Versioned Java constants | Append-only prose written in the same commit as the fix it describes. Read whole, never queried by field. A table would mean a schema migration per entry, and source control already provides history, review and rollback. |
| **Architecture documents** | Versioned Java constants | A graph of nodes, edges and layered views. Normalising it would take four or five tables and several joins to reassemble a payload that is always requested whole. That is modelling for its own sake. |
| **Identity and skill taxonomy** | Versioned Java constants | A handful of fields that change perhaps twice a year, read on every recruiter request. |
| **Recruiter summary** | Derived at request time | Assembled from the project catalogue and the log. There is no second copy of the résumé, so competency evidence cannot drift from the projects actually published. |

The general rule: **a table is for data whose lifecycle differs from the
code's.** Content edited by editing the repository does not qualify. Content
that arrives from a third party, from a visitor, or from a model does.

When an author-facing editor exists, the log moves. Until then it would be
ceremony.

---

## API

| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/health` | `{"status":"UP"}` and nothing else |
| `GET` | `/api/projects` | Curated order, strongest first |
| `GET` | `/api/projects/{projectId}` | 404 `PROJECT_NOT_FOUND` |
| `GET` | `/api/engineering` | Optional `?category=` filter |
| `GET` | `/api/engineering/{entryId}` | 404 `ENTRY_NOT_FOUND` |
| `GET` | `/api/architecture/{projectId}` | 404 `ARCHITECTURE_NOT_FOUND` |
| `GET` | `/api/recruiter` | Derived summary |
| `GET` | `/api/github` | Live snapshot + contribution calendar, cached 15 min |

All read-only, all public. **No authentication**, because none of these
endpoints has anything to protect. Adding a login to a public portfolio to
"demonstrate security" would be theatre; it belongs with the first genuinely
private endpoint, which is the contact inbox.

### Health

Spring Boot Actuator was deliberately not added. Its health endpoint reports
component detail — database reachability, disk space, driver versions — which
is useful internally and unnecessary exposure on a public URL. A three-line
controller returns exactly what a load balancer needs.

### Errors

One envelope for every failure:

```json
{
  "error": "PROJECT_NOT_FOUND",
  "message": "No project with id 'nope'",
  "status": 404,
  "path": "/api/projects/nope",
  "timestamp": "2026-08-10T…Z"
}
```

`error` is a stable machine-readable token. Unexpected failures are logged in
full server-side and answered with a fixed string, because exception text
routinely contains SQL, file paths and parameter values. `include-stacktrace`
and `include-message` are both `never`.

Path variables are validated against a slug pattern *before* any lookup, so
traversal and injection shapes are rejected at the boundary as 400s rather than
reaching the repository.

### CORS

Origins come from `PORTFOLIO_FRONTEND_URL` and are listed explicitly.
`allowedOrigins("*")` is not used: it is invalid with credentials, and would
have to be unwound the moment an authenticated endpoint appears.

## GitHub integration

```
browser -> GET /api/github -> GitHubController -> GitHubService -> GitHubClient -> api.github.com
```

The browser never talks to GitHub. Two reasons, and the second is the one that
matters: an unauthenticated browser call is limited to 60 requests/hour **per
visitor IP**, and an authenticated one would require shipping a token inside
the JavaScript bundle, where it is not a token any more.

### The token

`GITHUB_TOKEN` is read from the environment and is **optional**. Every endpoint
used is public and works unauthenticated; a token only raises the ceiling from
60 to 5000 requests/hour. It travels in exactly one direction — backend to
GitHub, as an `Authorization: Bearer` header — and it is:

* never returned in a response (`GitHubDto` has no field that could hold it),
* never logged (the startup line records *that* a token exists, not its value),
* never present in browser code (`.env.example` documents its absence, and a
  frontend test scans every source file for `VITE_GITHUB_TOKEN`, any
  `import.meta.env.*TOKEN`, and any reference to `api.github.com`).

### Caching

One `AtomicReference<Snapshot>` with a 15-minute TTL. No Caffeine, no
`@EnableCaching`, no Redis, no database table: the cache holds exactly one
value for the whole application, so a cache abstraction would be more code than
the thing it abstracts. At worst one upstream call per 15 minutes, which keeps
even the unauthenticated limit irrelevant no matter how much traffic arrives.

Two requests arriving after expiry can both call GitHub. That is a duplicate
request, not a correctness problem, and locking to prevent it would cost more
than the occasional extra call.

**A failed refresh does not serve the previous snapshot.** Stale data wearing a
fresh timestamp is exactly the kind of confident-but-wrong display this
portfolio is built to avoid.

### The contribution calendar (GraphQL)

The calendar is the one thing GitHub does **not** publish over REST. It exists
in exactly two places: the authenticated GraphQL API, and the profile page
HTML. Scraping was never an option, so it was previously absent and honestly
labelled as such. It now comes from GraphQL:

```
POST https://api.github.com/graphql   (Authorization: Bearer …)
  user(login:) → contributionsCollection → contributionCalendar
```

One query returns the whole year **and** everything needed for both streaks —
no second call, no pagination. With no `from`/`to` GitHub returns its own "past
year" window, the same one the profile page shows; supplying dates ourselves
would risk disagreeing with github.com by a day at either end.

**GraphQL is authenticated-only.** That makes the calendar the first part of
this integration a credential is genuinely required for, so it degrades on its
own: with no token the client does not even make the request, `contributions`
comes back **null**, and the REST-backed repositories and languages are
unaffected. Null renders as "unavailable" — never as an empty grid with zero
streaks, which would be a different and untrue claim.

**A GraphQL failure costs only the calendar.** It used to propagate out of the
service and return 503 for the whole endpoint — repositories, languages and
counts all disappeared because a separate, optional call had failed, with the
REST data already fetched and sitting in memory. The service now catches it and
reports `contributionsStatus`:

| Status | Meaning |
|---|---|
| `OK` | Calendar present. |
| `NO_TOKEN` | No token configured; nothing was sent. |
| `AUTH_FAILED` | A token IS configured and GitHub rejected it. |
| `RATE_LIMITED` | GraphQL limit exhausted. Transient. |
| `UNAVAILABLE` | Unreachable, timed out, or an unusable payload. Transient. |

`contributions: null` answered "is there a calendar?" and nothing else, so five
different situations collapsed into one null and the UI had to guess — which is
how the section came to tell a reader with a working token that a token was
needed. A degraded snapshot is also cached for one minute rather than fifteen,
so fixing a token does not mean waiting a quarter of an hour to find out
whether it worked.

Two failure modes are specific to GraphQL:

* it answers **HTTP 200 on failure**, putting the problem in `errors`. A caller
  checking only the status reads `data: null` as "no contributions" — a silent,
  plausible lie. Only the error *type* is used; messages can echo back account
  detail and scope names.
* a **401** means the token is bad, expired or revoked. That gets its own code,
  `GITHUB_AUTH_FAILED`, rather than the generic outage code, so a configuration
  problem is not mistaken for a network fault.

Streak arithmetic lives in `ContributionCalendar` as pure functions — no clock,
no HTTP — because it has more edge cases than the rest of the integration
combined. Dates stay strings until the last moment: GitHub reports days in the
account's timezone, and converting through the server's zone would shift day
boundaries and silently change both numbers.

**The current-streak rule: an empty today does not break it.** The day is not
over. A strict reading reports zero every morning until the first push, which
reads as broken rather than as accurate. Two empty days is a real break.

`level` is GitHub's own 0-4 quartile, kept rather than re-derived from the
count: the thresholds are relative to the account's busiest day, so recomputing
them would produce a grid that disagrees with github.com.

### What is deliberately absent

| Not shown | Why |
|---|---|
| Followers / following | Vanity metrics. They previously occupied two of the three headline statistics on the section. |
| Byte-accurate language shares | Would need `GET /repos/{owner}/{repo}/languages` **per repository**, multiplying the request count by the size of the account. The API returns a count of repositories by *primary* language instead, and the UI says so in as many words. |
| Private repositories | Filtered out in the service, not merely absent because no token is configured — so adding a token can never start publishing private work. |
| Forks | They are not the author's engineering. |

### Failure mapping

| Upstream | Code | HTTP |
|---|---|---|
| Connection refused, DNS failure, timeout | `GITHUB_UNAVAILABLE` | 503 |
| 403/429 **with** `X-RateLimit-Remaining: 0` | `GITHUB_RATE_LIMITED` | 503 |
| 403 with quota remaining, 5xx, unparseable body | `GITHUB_UNAVAILABLE` | 503 |
| 404 | `GITHUB_USER_NOT_FOUND` | 404 |

GitHub's own response body is never read and never forwarded. The codes above
are our vocabulary, decided at the call site, and they reuse the same
`ApiError` envelope as every other failure.

Nothing calls GitHub during startup, so a GitHub outage degrades one section
and nothing else. `GitHubDegradationIT` boots the whole application with the
GitHub base URL pointed at a closed port and asserts exactly that.

---

## Schema and migrations

Three tables — `project`, `project_stack`, `project_highlight` — with the two
collections ordered by an explicit `position` column and cascading from the
parent.

**Flyway owns the schema; Hibernate runs with `ddl-auto: validate`.** If a
migration and an entity ever disagree, the application refuses to start. That
is the desired behaviour: a silent schema drift is far more expensive than a
loud startup failure.

- `V1__project_catalogue.sql` — schema, with `CHECK` constraints on `domain`
  and `form` so invalid values cannot be inserted by any path, and a unique
  index on `display_order` so two projects cannot claim the same position.
- `V2__project_seed.sql` — the catalogue.

Migrations are forward-only and never edited after they are applied.

---

## Demo → API transition

The frontend seam introduced earlier already isolates the UI from its source:

```
components → src/api → data/content.ts     (today)
components → src/api → Spring Boot         (target)
```

This phase adds the other half — `src/api/http.ts`, a typed client whose return
shapes match the DTOs — **without switching anything on**. `VITE_DATA_SOURCE`
defaults to `demo`, and only an exact `"api"` opts in.

The switchover is deliberately a separate phase, because it means converting
the selectors from synchronous to promise-returning and giving every consumer
loading, error and empty states. Doing that in the same change as introducing a
backend would make any regression impossible to attribute.

### Contract change

`Project` gained a required `id`. `GET /api/projects/{id}` needs an
identifier, and keying on the title would break the moment a title is edited.
The TypeScript type, the local data and the Flyway seed all use the same five
slugs, and a script verifies they match.

Everything else is unchanged: `ProjectDto` and `EngineeringEntryDto` are field-
for-field identical to the TypeScript interfaces, and `ArchitectureDto`
deliberately mirrors the existing nested architecture model rather than
introducing a second, normalised schema the UI would have to be rewritten for.

Optional fields are omitted from JSON rather than sent as `null`, matching the
TypeScript optional-property contract.

---

## Testing

| Test | Kind | Needs |
|---|---|---|
| `HealthControllerTest` | `@WebMvcTest` | nothing |
| `EngineeringControllerTest` | `@WebMvcTest` | nothing |
| `EngineeringValidationTest` | `@WebMvcTest` | nothing |
| `ArchitectureControllerTest` | `@WebMvcTest` | nothing |
| `GitHubControllerTest` | `@WebMvcTest` | nothing |
| `GitHubClientTest` | plain JUnit + `MockRestServiceServer` | nothing |
| `ContributionCalendarTest` | plain JUnit, pure functions | nothing |
| `GitHubServiceTest` | plain JUnit + injected `Clock` | nothing |
| `GitHubTokenSafetyTest` | plain JUnit + Logback `ListAppender` | nothing |
| `ProjectApiIT` | `@SpringBootTest` | Docker |
| `RecruiterApiIT` | `@SpringBootTest` | Docker |
| `SchemaMigrationIT` | `@SpringBootTest` | Docker |
| `GitHubDegradationIT` | `@SpringBootTest` | Docker |
| `RouteRegistrationIT` | `@SpringBootTest` | Docker |

Integration tests run against a **real PostgreSQL 16 in Testcontainers**, not
H2. The schema uses `CHECK` constraints and PostgreSQL-flavoured migrations, so
an in-memory substitute would be testing a different database than the one that
runs in production — which is exactly the class of defect Testcontainers exists
to catch.

There is no Docker guard. An earlier `@EnabledIf("dockerAvailable")` meant the
integration tests skipped silently on a machine without Docker — and, worse,
one version of it let Spring fall back to the *developer's own database* and
migrate it. The tests now fail loudly if Testcontainers cannot start, because a
green run that proved nothing is the worse outcome.

### Route registration is asserted, not assumed

`RouteRegistrationIT` reads the `RequestMappingHandlerMapping` the real
application builds and asserts that every documented route is in it, including
`GET /api/github` bound to `GitHubController#snapshot`. It then performs the
request and asserts a 200 snapshot body with **no `error` field**.

This exists because a green suite did not previously imply a working route.
`@WebMvcTest(GitHubController.class)` registers the named controller *directly*,
so it proves the mapping annotation is right and says nothing about whether the
running application would find the class. `GitHubDegradationIT` did cover the
real context, but only in the outage configuration and only by asserting 503 —
a guarantee a reader has to derive rather than read.

The route list is a constant in the test. Adding a controller without adding it
there is a one-line failure, so the next endpoint cannot silently fail to
register either.

`StartupRouteLog` prints the same list at INFO on startup, which turns "is the
server I am curling the one I just built?" into a glance at the log.

### The GitHub tests never touch GitHub

Every one of them stubs the transport: `MockRestServiceServer` for the client,
a counting fake for the service, a stub service for the controller, and a
closed port for the integration test. A suite whose result depends on a third
party's availability and rate limit is not a suite.

Time is injected through a `Clock` bean, so cache-expiry behaviour is asserted
by moving a fake clock rather than by sleeping. A sleeping test is a slow test
that still flakes.

Four properties are asserted directly because they are the ones that would
matter if they were ever wrong:

1. the token is sent to GitHub and appears in no response body,
2. the token appears in no log line and in no exception message or stack trace,
3. an absent token is a supported configuration, not a startup failure,
4. an unreachable GitHub does not prevent the application from starting.

---

## Verification

**Java compilation and runtime verification were not performed.** The
development sandbox has a Java 11 JRE only — no `javac`, no Maven, no Docker,
no PostgreSQL. Nothing in this module has been compiled, started, or executed.

What *was* verified, by inspection:

- every declared package matches its directory (30 files)
- every cross-package type reference has a matching import
- every `@Column` name exists in the Flyway schema (17/17)
- seed values satisfy both `CHECK` constraints
- backend project ids match the frontend slugs exactly
- DTO field sets match the TypeScript interfaces field for field

Everything else — that it compiles, that the context starts, that Hibernate
validates against the migrated schema, that the tests pass — has to be
confirmed locally.
