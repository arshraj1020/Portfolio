# Deployment

The smallest shape that actually runs this application:

```
Vercel (static frontend)  ──►  one Spring Boot service  ──►  managed PostgreSQL
                                        │
                                        └──►  api.github.com  (backend only)
```

Three moving parts. No container orchestration, no cache tier, no queue, no
gateway. Every one of those would add a failure mode without removing one —
this is a read-only site with a 15-minute cache in front of its only upstream.

**No provider is named below except Vercel**, which is already configured. The
backend build and start commands are ordinary Maven and Java, so anything that
runs a JVM will take them.

**Deploying to Render?** Section 7 is a step-by-step for that specific
platform, including the Docker requirement and the `postgres://` conversion.

---

## 1. Database

Provision managed PostgreSQL 16 and note the connection details.

### The `postgres://` trap

Managed providers hand out a URI like:

```
postgres://myuser:mypassword@db.example.com:5432/portfolio
```

**Spring cannot use that.** It needs a JDBC URL, with credentials passed
separately:

```bash
PORTFOLIO_DB_URL=jdbc:postgresql://db.example.com:5432/portfolio
PORTFOLIO_DB_USER=myuser
PORTFOLIO_DB_PASSWORD=mypassword
```

If the provider requires TLS — most managed ones do — append it:

```
jdbc:postgresql://db.example.com:5432/portfolio?sslmode=require
```

This is the single most common reason a Spring Boot deployment fails on first
boot, and the error message (`Driver claims to not accept jdbcUrl`) does not
explain it.

Nothing else is needed. Flyway creates the schema on first startup.

## 2. Backend

| Setting | Value |
|---|---|
| Java | 21 |
| Build | `mvn -B -DskipTests clean package` |
| Start | `java -jar target/portfolio-backend-0.1.0-SNAPSHOT.jar` |
| Health check | `GET /api/health` → `{"status":"UP"}` |
| Port | reads `PORT` from the environment |

Tests are skipped in the build on purpose: the integration suite needs Docker,
which a build container generally cannot provide. Run `mvn clean verify`
locally or in CI, not on the deploy host.

### Environment

```bash
SPRING_PROFILES_ACTIVE=prod          # REQUIRED. Removes all dev defaults.

PORTFOLIO_DB_URL=jdbc:postgresql://…
PORTFOLIO_DB_USER=…
PORTFOLIO_DB_PASSWORD=…

PORTFOLIO_FRONTEND_URL=https://your-site.vercel.app
GITHUB_USERNAME=arshraj1020
GITHUB_TOKEN=                        # optional, see below
```

**`SPRING_PROFILES_ACTIVE=prod` is not optional.** Without it the service
inherits the development defaults and starts perfectly while pointing at
`localhost:5432` and allowing CORS only from `localhost:5173` — a deployment
that looks healthy, answers `curl`, and is broken in every browser. The prod
profile has no defaults, so a missing variable stops startup with a message
naming the property.

### About `GITHUB_TOKEN`

Still optional, but it now decides how much of the GitHub section appears:

| | Without a token | With a token |
|---|---|---|
| Repositories, languages, counts | ✅ public REST | ✅ |
| Contribution graph, streaks, totals | ❌ shown as unavailable | ✅ |

The contribution calendar exists only in GitHub's **authenticated GraphQL API**.
There is no REST endpoint for it, and the alternative — scraping the profile
page — is not something this project does. So a deployment without a token gets
an honest "unavailable" for the graph and everything else as normal; the
endpoint never fails because of a missing credential.

Rate limits are not a reason to set one. REST is 60/hr unauthenticated, GraphQL
costs 1 point of 5000/hr, and the 15-minute cache means at most one call per
window either way.

If you do set one: a **fine-grained token with read-only access to public
repositories**. Nothing more — the contribution calendar needs no extra scope.
It is sent only to GitHub, as an `Authorization: Bearer` header, and never
appears in a response or a log line; `GitHubTokenSafetyTest` asserts both, and
`GitHubServiceTest` additionally asserts the GraphQL query itself never reaches
the browser.

A rejected token reports `GITHUB_AUTH_FAILED` rather than a generic outage, so
an expired credential does not send you hunting a network fault.

### Migrations

Flyway runs at startup, before traffic is served, from
`backend/src/main/resources/db/migration`. There is no separate migration step
to remember, and `spring.jpa.hibernate.ddl-auto=validate` means the application
can check the schema but never change it.

Two consequences worth knowing:

* A migration failure stops the deploy. That is intended — a half-migrated
  database serving requests is worse than a rollback.
* On a second instance, Flyway takes a lock and the later start waits. Safe,
  but this deployment is single-instance by design; revisit before scaling out.

## 3. Frontend

Vercel, using the committed `vercel.json`:

| Setting | Value |
|---|---|
| Build | `npm run build` |
| Output | `dist` |
| Rewrite | `/(.*)` → `/` (single-page app) |

Environment variables:

```
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=https://your-backend-url
```

**These are build-time values.** Vite inlines them into the JavaScript at build
time, so changing either in the Vercel dashboard has no effect until you
redeploy. There is no runtime configuration to change.

That is also why no secret may ever go in a `VITE_` variable: it would be
published in a static asset. `GITHUB_TOKEN` belongs to the backend only.

## 4. Order of operations

CORS makes this circular unless you go in this order:

1. Deploy the **database**.
2. Deploy the **backend** with `PORTFOLIO_FRONTEND_URL` set to the frontend URL
   you are about to use. (Vercel's project URL is predictable; use it.)
3. Deploy the **frontend** with `VITE_API_BASE_URL` set to the backend URL.
4. If either URL turns out different, update the other side's variable and
   redeploy that side.

## 5. Verify

```bash
API=https://your-backend-url

curl -i $API/api/health                        # 200 {"status":"UP"}
curl -s $API/api/projects | head -c 200        # catalogue
curl -s $API/api/github   | head -c 200        # live snapshot
curl -i $API/api/nope                          # 404, our envelope, no stack trace

# CORS: the configured origin is echoed back
curl -sI -H "Origin: https://your-site.vercel.app" $API/api/health \
  | grep -i access-control-allow-origin

# and an unlisted origin is refused
curl -so /dev/null -w '%{http_code}\n' -H "Origin: https://evil.example" $API/api/health
```

In the startup log, two lines confirm the deployment is the build you think it
is and is configured for the site you think it is:

```
CORS enabled for /api/** from [https://your-site.vercel.app]
Mapped 8 API routes: GET /api/architecture/{projectId}, … GET /api/github
```

A missing route means the process is running older code. A localhost origin
means `SPRING_PROFILES_ACTIVE=prod` was not set.

## 6. Known limitations

1. **Cold starts.** Free tiers suspend an idle service; the first request after
   a sleep can take ~30 s. The frontend shows a loading state and then a
   timeout error at 8 s, so a cold backend looks like a failure to a visitor.
   A paid always-on instance is the only real fix.
2. **The GitHub cache is per-instance.** Two instances mean two caches and two
   upstream calls per window. Irrelevant at one instance.
3. **Single instance assumed.** Concurrent startups serialise on the Flyway
   lock rather than failing, but nothing here has been tested horizontally.
4. **No CI.** `mvn clean verify` and `npm run test:run` are run by hand.
5. **No monitoring.** `GET /api/health` is a liveness check and nothing more —
   it does not report database reachability, deliberately, because that detail
   does not belong on a public URL.
6. **Frontend configuration is baked at build time**, so switching backends
   always costs a redeploy.

---

## 7. Render, specifically

### Why Docker is required here

Render's language selector has no Java option — its native runtimes are Node,
Python, Ruby, Go, Rust, Elixir and PHP. **Docker is the supported path for a
JVM service on Render**, which is why `backend/Dockerfile` exists. There is no
Maven wrapper in this repository, so the build stage brings its own Maven.

Tests are skipped inside the image build (`-Dmaven.test.skip=true`). The
integration suite needs a Docker daemon for Testcontainers, and a build
container does not have one. Run `mvn clean verify` locally; the deploy host is
the wrong place for it.

### Port

`PORT` defaults to **10000** on Render, and the application already reads
`${PORT:${PORTFOLIO_PORT:8080}}`. Nothing needs changing and nothing hardcodes
8080 in production — local development keeps its 8080 default.

### The database: create it ONCE, in the dashboard

`render.yaml` deliberately has **no `databases:` block**. Two reasons:

1. A `databases:` entry creates a *new* instance unless the name matches one
   that already exists — so applying the blueprint over a database you made
   earlier under a different name silently stands up a second, empty one.
2. It would not help anyway. Render's `fromDatabase` reference yields
   `postgres://user:pass@host:5432/db`, and Spring needs a JDBC URL with
   credentials passed separately. No blueprint expression converts between
   them, so `PORTFOLIO_DB_URL` must be entered by hand either way.

Create it: **New > Postgres**, free plan, **same region as the web service**
(the blueprint uses `oregon`). Then from its **Connections** page:

| Render field | Goes into |
|---|---|
| Hostname + Port + Database | `PORTFOLIO_DB_URL` as `jdbc:postgresql://HOST:5432/DBNAME` |
| Username | `PORTFOLIO_DB_USER` |
| Password | `PORTFOLIO_DB_PASSWORD` |

Use the **Internal** hostname if the service and database share a region.
If you use the **External** hostname, append `?sslmode=require`.

Do **not** paste Render's `postgres://…` connection string into
`PORTFOLIO_DB_URL`. The failure is `Driver claims to not accept jdbcUrl`, and
the message does not explain itself.

### Step by step

1. **New > Postgres** — free plan, region `oregon`. Wait for it to be
   available, then open **Connections** and keep the tab.
2. **New > Blueprint** — select this repository. Render reads `render.yaml`.
3. Render prompts for every `sync: false` variable. Fill in:
   `PORTFOLIO_DB_URL`, `PORTFOLIO_DB_USER`, `PORTFOLIO_DB_PASSWORD`,
   `PORTFOLIO_FRONTEND_URL`, and `GITHUB_TOKEN` (optional — leave blank).
   For `PORTFOLIO_FRONTEND_URL` use the frontend origin you intend to use; if
   the frontend is not deployed yet, put the Vercel URL in and correct it
   later.
4. **Apply**. First build takes several minutes — Maven downloads its
   dependencies into a cold layer cache.
5. When it is live, check the logs for these two lines. They are the fastest
   confirmation that the right build is running and is configured for the right
   site:

   ```
   CORS enabled for /api/** from [https://your-frontend]
   Mapped 8 API routes: GET /api/architecture/{projectId}, … GET /api/github
   ```

6. `curl -i https://arsh-portfolio-api.onrender.com/api/health` → `200`.
7. Set `VITE_API_BASE_URL` on the frontend to the backend URL and redeploy it.
   Vite inlines that value at build time, so a dashboard edit alone does
   nothing until the frontend rebuilds.

### Free-tier reality

A free web service sleeps after 15 minutes idle and takes ~30 s to wake. The
frontend times out at 8 s, so the first visitor after a quiet period sees the
GitHub section's error state rather than a spinner. A paid instance is the only
real fix; the alternative is to keep the frontend in demo mode
(`VITE_DATA_SOURCE=demo`) and treat the backend as an interview artefact.
