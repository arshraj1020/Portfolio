# Arsh Raj — Portfolio

A full-stack engineering portfolio. The frontend is a single scrolling
experience with a GLSL particle system behind it; the backend is a Spring Boot
API that serves the project catalogue, the engineering log, the architecture
documents and a live GitHub snapshot.

The site runs with or without the backend. `VITE_DATA_SOURCE=demo` reads local
data and makes **zero** network requests; `api` reads the Spring Boot service
and, if it is unreachable, shows an error rather than quietly serving stale
local data.

## Local development

```bash
# frontend — http://localhost:5173
npm install
npm run dev

# backend — http://localhost:8080  (optional; needs Java 21 + PostgreSQL 16)
cd backend
mvn spring-boot:run
```

To point the frontend at the backend, put this in `.env.local`:

```
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=http://localhost:8080
```

Checks: `npm run build && npm run test:run && npm run lint`, and `mvn clean
verify` in `backend/` (integration tests need Docker). More in
[docs/development.md](docs/development.md).

## Environment variables

**Frontend** — build-time only. Vite inlines these into the bundle, so nothing
here may ever be a secret.

| Variable | Required | Notes |
|---|---|---|
| `VITE_DATA_SOURCE` | no | `api` switches to the backend. Anything else means demo. |
| `VITE_API_BASE_URL` | with `api` | Base URL of the backend. No trailing slash needed. |

**Backend** — runtime. Required only under `SPRING_PROFILES_ACTIVE=prod`, which
removes every development default so a missing value stops startup.

| Variable | Required in prod | Notes |
|---|---|---|
| `PORT` | injected by host | Falls back to `PORTFOLIO_PORT`, then 8080. |
| `PORTFOLIO_DB_URL` | **yes** | **JDBC** URL: `jdbc:postgresql://host:5432/db` |
| `PORTFOLIO_DB_USER` | **yes** | |
| `PORTFOLIO_DB_PASSWORD` | **yes** | |
| `PORTFOLIO_FRONTEND_URL` | **yes** | Comma-separated origins for CORS. No wildcard. |
| `GITHUB_USERNAME` | **yes** | Not a secret. |
| `GITHUB_TOKEN` | no | Without it: repos and languages. With it: **also the contribution graph and streaks**, which exist only in GitHub's authenticated GraphQL API. |

There is deliberately **no `VITE_GITHUB_TOKEN`**. GitHub is called only by the
backend; a token in a `VITE_` variable ships inside the JavaScript bundle and
is not a secret any more. A test scans every source file to keep it that way.

## Production deployment

Frontend on Vercel, backend as one Spring Boot service, database as managed
PostgreSQL. Nothing else — no containers to orchestrate, no cache tier, no
queue.

```
Vercel (static)  ──►  Spring Boot service  ──►  managed PostgreSQL
                              │
                              └──►  api.github.com   (backend only)
```

```bash
# backend build and start
mvn -B -DskipTests clean package
java -jar target/portfolio-backend-0.1.0-SNAPSHOT.jar
```

Set `SPRING_PROFILES_ACTIVE=prod`. Flyway migrates on startup; health check is
`GET /api/health`. Full runbook, including the `postgres://` → JDBC conversion
that catches most people out: [docs/deployment.md](docs/deployment.md).

## Architecture

```
components  ->  src/api  ->  [ demo data | HTTP client ]  ->  Spring Boot  ->  PostgreSQL
                                                                    └──────►  GitHub REST
```

One dependency direction. Components never import `src/data`, never call
`fetch`, and never see a backend DTO — asserted by test. `fetch` exists in
exactly one file, `src/api/http.ts`.

The backend is a modular monolith: read-only endpoints, no authentication,
because nothing here is private. Flyway owns the schema and Hibernate runs in
`validate` mode, so a running process can never alter it.

- [docs/portfolio-architecture.md](docs/portfolio-architecture.md) — frontend and the 3D layer
- [docs/backend-architecture.md](docs/backend-architecture.md) — API, schema, GitHub integration, testing
- [docs/development.md](docs/development.md) — day-to-day workflow
- [docs/deployment.md](docs/deployment.md) — production runbook

## API

All read-only, all public, all returning one error envelope.

| Endpoint | Returns |
|---|---|
| `GET /api/health` | `{"status":"UP"}` |
| `GET /api/projects` · `/{projectId}` | Project catalogue |
| `GET /api/engineering` · `/{entryId}` | Engineering log (`?category=` filter) |
| `GET /api/architecture/{projectId}` | Architecture document |
| `GET /api/recruiter` | Derived one-page summary |
| `GET /api/github` | Live GitHub snapshot + contribution calendar and streaks, cached 15 minutes |

```json
{ "error": "GITHUB_UNAVAILABLE", "message": "GitHub could not be reached",
  "status": 503, "path": "/api/github", "timestamp": "2026-08-10T…Z" }
```

`error` is a stable token from our own vocabulary. Stack traces, SQL, exception
text and upstream response bodies are never returned.

---

Arsh Raj · officialarshraj@gmail.com · [github.com/arshraj1020](https://github.com/arshraj1020)
