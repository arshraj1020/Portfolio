import type { ArchitectureProject } from '../api/architecture-types';

/**
 * Architecture data.
 *
 * SOURCING RULE: every node, edge, class name and status below is taken from
 * the project's own repository documentation. Nothing is inferred from what a
 * Spring Boot application "usually" looks like.
 *
 * For VakilConnect that source is the README at
 * github.com/arshraj1020/vakil-connect — its architecture flowchart, request
 * sequence diagram, layering notes, tech-stack table, project structure, and
 * its "Known limitations" and "Roadmap" sections. The last two are what make
 * the implemented/planned split trustworthy: the repository itself states that
 * the AI layer and object storage do not exist yet.
 */

const vakilconnect: ArchitectureProject = {
  projectId: 'vakilconnect',
  title: 'VakilConnect',
  status: 'v1.0 release candidate',
  summary:
    'A three-role legal consultation platform — clients book, lawyers publish their practice, administrators verify credentials. A Next.js frontend over a Spring Boot API and a Flyway-managed PostgreSQL schema.',
  source: 'Repository README — architecture diagram, request sequence, and known limitations',
  sourceUrl: 'https://github.com/arshraj1020/vakil-connect',

  nodes: [
    {
      id: 'frontend',
      label: 'Next.js 15 Frontend',
      kind: 'client',
      status: 'implemented',
      technology: ['Next.js 15', 'React 19', 'TypeScript 5.7', 'TanStack Query', 'Zustand'],
      responsibility: 'Client, lawyer and admin portals.',
      module: 'frontend/src/app — App Router, (public) and (protected) groups',
      detail:
        'Three portals from one App Router application, organised by feature rather than by component type. Server state is held by TanStack Query; Zustand is limited to session and UI state. Forms share Zod schemas with the API contract so validation rules are not written twice.',
    },
    {
      id: 'middleware',
      label: 'Edge middleware',
      kind: 'edge',
      status: 'implemented',
      technology: ['Next.js middleware'],
      responsibility: 'Redirects unauthenticated navigation before a page renders.',
      module: 'frontend/src/middleware',
      detail:
        'Checks only whether a token cookie is PRESENT — it never inspects claims. The JWT deliberately carries no role, so the middleware cannot make an authorization decision and does not pretend to. It is a routing convenience; the real gate is server-side.',
    },
    {
      id: 'api',
      label: 'Spring Boot 3.5 API',
      kind: 'service',
      status: 'implemented',
      technology: ['Java 21', 'Spring Boot 3.5', 'Spring Security', 'Spring Data JPA', 'Hibernate 6'],
      responsibility: 'Auth, RBAC, lawyers, appointments, reviews, admin and reference data.',
      module: 'backend/src/main/java/com/arshraj/vakilconnect',
      detail:
        'Packaged by feature — auth, user, lawyer, appointment, review, admin, reference — with security, common and config alongside. Errors share one envelope (timestamp, status, error, message, path, fieldErrors) so every client parses failures the same way.',
    },
    {
      id: 'jwt-filter',
      label: 'JwtAuthenticationFilter',
      kind: 'security',
      status: 'implemented',
      technology: ['Spring Security', 'JWT', 'BCrypt'],
      responsibility: 'Validates the bearer token, loads the user, checks the account is active.',
      module: 'backend/.../security',
      detail:
        'Runs on every authenticated request: validate the token, load the user, confirm the account is still active. Deactivated and deleted users are rejected with 401 rather than falling through to a 500. Passwords are hashed with BCrypt, and JWT_SECRET has no default value — the application refuses to start without one, so a committed fallback secret cannot reach production.',
    },
    {
      id: 'rbac',
      label: 'Role authorization',
      kind: 'security',
      status: 'implemented',
      technology: ['Spring Security'],
      responsibility: 'Enforces CLIENT / LAWYER / ADMIN permissions server-side.',
      detail:
        'Authorization happens here because this is the only place it is authoritative. The token carries no role claim, so a tampered client cannot escalate. Covered by an integration suite that walks the full anonymous / CLIENT / LAWYER / ADMIN matrix including token revocation.',
    },
    {
      id: 'controller',
      label: 'Controller',
      kind: 'service',
      status: 'implemented',
      technology: ['Spring MVC'],
      responsibility: 'HTTP boundary. Speaks DTOs only.',
      module: 'e.g. appointment/AppointmentController',
      detail:
        'Controllers never see entities and never return them. Request validation happens at this boundary, and a GlobalExceptionHandler maps typed exceptions onto 400 / 401 / 403 / 404 / 409 so no stack trace ever reaches a client.',
    },
    {
      id: 'service',
      label: 'Service',
      kind: 'service',
      status: 'implemented',
      technology: ['Spring', '@Transactional'],
      responsibility: 'Business rules and transaction boundaries.',
      module: 'e.g. appointment/AppointmentService',
      detail:
        'Where the booking rules live: appointments are validated against the lawyer’s published weekly availability, and the lifecycle runs pending → accepted / rejected → completed / cancelled. Entities do not leave this layer. A missing @Transactional here once produced a verified-but-500 admin action, which the integration tests caught.',
    },
    {
      id: 'repository',
      label: 'Repository',
      kind: 'data',
      status: 'implemented',
      technology: ['Spring Data JPA', 'Hibernate 6'],
      responsibility: 'Scoped queries and persistence.',
      module: 'e.g. appointment/AppointmentRepository',
      detail:
        'Ownership-scoped queries and dashboard aggregates. Tested directly against a real PostgreSQL instance — which is how a min(uuid) aggregate that does not exist in PostgreSQL, and a lower(bytea) failure from untyped null parameters, were found before release.',
    },
    {
      id: 'postgres',
      label: 'PostgreSQL 16',
      kind: 'data',
      status: 'implemented',
      technology: ['PostgreSQL 16', 'Flyway', 'pg_trgm'],
      responsibility: 'System of record. Schema owned by Flyway.',
      module: 'backend/src/main/resources/db/migration — V1 to V6',
      detail:
        'Flyway owns the schema and Hibernate runs with ddl-auto: validate, so the application will not start against a schema the migrations did not build. Reference data — countries, states, cities, languages — is normalised with historical aliases, so "Bombay" resolves to Mumbai, and city typeahead is backed by trigram indexes.',
    },
    {
      id: 'unique-index',
      label: 'Partial unique index',
      kind: 'data',
      status: 'implemented',
      technology: ['PostgreSQL'],
      responsibility: 'Makes double-booking impossible rather than unlikely.',
      detail:
        'The constraint that prevents two clients holding the same slot is a partial unique index in the database, not a check in application code. An application-level check reads then writes, and two concurrent requests can both pass the read — the database constraint cannot be raced.',
    },
    {
      id: 'prometheus',
      label: 'Prometheus metrics',
      kind: 'observability',
      status: 'implemented',
      technology: ['Micrometer', 'Spring Boot Actuator', 'Prometheus'],
      responsibility: 'Application metrics on a dedicated management port.',
      detail:
        'Exposed on port 9091, separate from the application port so metrics are not reachable on the public surface. Includes migration-observability counters used to decide when the reference-data cutover is safe to clean up.',
    },
    {
      id: 'ai-layer',
      label: 'FastAPI AI layer',
      kind: 'external',
      status: 'planned',
      technology: ['FastAPI'],
      responsibility: 'Lawyer recommendations and case summarisation.',
      detail:
        'Not built. Listed under "Later" on the repository roadmap. It appears here because the API boundary was shaped with it in mind, but nothing calls it and no code exists.',
    },
    {
      id: 'object-storage',
      label: 'Object storage',
      kind: 'external',
      status: 'planned',
      technology: [],
      responsibility: 'Document upload and retrieval.',
      detail:
        'Not built. Document handling is on the roadmap; there is currently no upload path, no bucket and no storage integration.',
    },
    {
      id: 'login',
      label: 'Login request',
      kind: 'client',
      status: 'implemented',
      technology: [],
      responsibility: 'POST /api/auth/login with credentials.',
      detail:
        'Registration is atomic and single-step for both clients and lawyers — a lawyer signup that fails partway does not leave a half-created account. On success the client receives a single 24-hour JWT. There is no refresh token: expiry surfaces as a redirect to login, which the repository lists as a known limitation.',
    },
    {
      id: 'client-request',
      label: 'Authenticated request',
      kind: 'client',
      status: 'implemented',
      technology: [],
      responsibility: 'POST /api/client/appointments with a bearer token.',
      detail:
        'A booking request from a signed-in client. Carries the JWT as a bearer token; the client cannot assert its own role, because the token has no role claim to assert.',
    },
  ],

  edges: [
    { id: 'e-fe-api', from: 'frontend', to: 'api', label: 'REST over HTTPS', status: 'implemented' },
    { id: 'e-api-pg', from: 'api', to: 'postgres', label: 'JDBC', status: 'implemented' },
    { id: 'e-api-prom', from: 'api', to: 'prometheus', label: 'scrape :9091', status: 'implemented' },
    { id: 'e-api-ai', from: 'api', to: 'ai-layer', label: 'not built', status: 'planned' },
    { id: 'e-api-storage', from: 'api', to: 'object-storage', label: 'not built', status: 'planned' },

    { id: 'e-login-mw', from: 'login', to: 'middleware', label: 'navigate', status: 'implemented' },
    { id: 'e-mw-filter', from: 'middleware', to: 'jwt-filter', label: 'Bearer token', status: 'implemented' },
    { id: 'e-filter-rbac', from: 'jwt-filter', to: 'rbac', label: 'authenticated', status: 'implemented' },
    { id: 'e-rbac-pg', from: 'rbac', to: 'postgres', label: 'authorized query', status: 'implemented' },

    { id: 'e-req-controller', from: 'client-request', to: 'controller', label: 'DTO in', status: 'implemented' },
    { id: 'e-controller-service', from: 'controller', to: 'service', label: 'validated DTO', status: 'implemented' },
    { id: 'e-service-repo', from: 'service', to: 'repository', label: '@Transactional', status: 'implemented' },
    { id: 'e-repo-index', from: 'repository', to: 'unique-index', label: 'insert', status: 'implemented' },
    { id: 'e-index-pg', from: 'unique-index', to: 'postgres', label: 'commit or 409', status: 'implemented' },
  ],

  views: [
    {
      id: 'system',
      name: 'System',
      summary:
        'The whole platform. Two side channels hang off the API — one shipped, two not yet built.',
      layers: [['frontend'], ['api'], ['postgres']],
      aside: { from: 'api', nodeIds: ['prometheus', 'ai-layer', 'object-storage'] },
    },
    {
      id: 'auth',
      name: 'Authentication',
      summary:
        'Where a request proves who it is. The interesting decision is what the middleware deliberately does not do.',
      layers: [['login'], ['middleware'], ['jwt-filter'], ['rbac'], ['postgres']],
    },
    {
      id: 'booking',
      name: 'Booking',
      summary:
        'One appointment request through the layers. The last hop is a database constraint, not application code.',
      layers: [
        ['client-request'],
        ['controller'],
        ['service'],
        ['repository'],
        ['unique-index'],
        ['postgres'],
      ],
    },
  ],
};

/**
 * Only projects whose architecture can be described from real sources appear
 * here. A project with no verifiable architecture is simply absent — the
 * viewer shows no entry point for it rather than an invented diagram.
 */
export const architectureProjects: ArchitectureProject[] = [vakilconnect];
