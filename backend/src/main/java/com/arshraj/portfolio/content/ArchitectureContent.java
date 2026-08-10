package com.arshraj.portfolio.content;

import com.arshraj.portfolio.dto.ArchitectureDto;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Architecture documents, as versioned constants.
 *
 * Also deliberately not in PostgreSQL. An architecture document is a graph of
 * nodes, edges and layered views; normalising it would take four or five
 * tables and several joins to reassemble a payload that is always requested
 * whole and never queried by field. That is modelling for its own sake.
 *
 * Every fact below comes from the project's own repository documentation, and
 * the implemented/planned split is taken from its README rather than assumed.
 */
public final class ArchitectureContent {

  private ArchitectureContent() {}

  private static ArchitectureDto.Node node(
      String id, String label, String kind, String status, List<String> tech,
      String responsibility, String module, String detail) {
    return new ArchitectureDto.Node(id, label, kind, status, tech, responsibility, module, detail);
  }

  private static final ArchitectureDto VAKILCONNECT = new ArchitectureDto(
      "vakilconnect",
      "VakilConnect",
      "v1.0 release candidate",
      "A three-role legal consultation platform — clients book, lawyers publish their practice, administrators verify credentials. A Next.js frontend over a Spring Boot API and a Flyway-managed PostgreSQL schema.",
      "Repository README — architecture diagram, request sequence, and known limitations",
      "https://github.com/arshraj1020/vakil-connect",
      List.of(
          node("frontend", "Next.js 15 Frontend", "client", "implemented",
              List.of("Next.js 15", "React 19", "TypeScript 5.7", "TanStack Query", "Zustand"),
              "Client, lawyer and admin portals.",
              "frontend/src/app — App Router, (public) and (protected) groups",
              "Three portals from one App Router application, organised by feature rather than by component type. Server state is held by TanStack Query; Zustand is limited to session and UI state."),
          node("middleware", "Edge middleware", "edge", "implemented",
              List.of("Next.js middleware"),
              "Redirects unauthenticated navigation before a page renders.",
              "frontend/src/middleware",
              "Checks only whether a token cookie is PRESENT — it never inspects claims. The JWT deliberately carries no role, so the middleware cannot make an authorization decision and does not pretend to."),
          node("api", "Spring Boot 3.5 API", "service", "implemented",
              List.of("Java 21", "Spring Boot 3.5", "Spring Security", "Spring Data JPA", "Hibernate 6"),
              "Auth, RBAC, lawyers, appointments, reviews, admin and reference data.",
              "backend/src/main/java/com/arshraj/vakilconnect",
              "Packaged by feature — auth, user, lawyer, appointment, review, admin, reference — with security, common and config alongside. Errors share one envelope so every client parses failures the same way."),
          node("jwt-filter", "JwtAuthenticationFilter", "security", "implemented",
              List.of("Spring Security", "JWT", "BCrypt"),
              "Validates the bearer token, loads the user, checks the account is active.",
              "backend/.../security",
              "Runs on every authenticated request. Deactivated and deleted users are rejected with 401 rather than falling through to a 500. JWT_SECRET has no default, so the application refuses to start without one."),
          node("rbac", "Role authorization", "security", "implemented",
              List.of("Spring Security"),
              "Enforces CLIENT / LAWYER / ADMIN permissions server-side.",
              null,
              "Authorization happens here because this is the only place it is authoritative. The token carries no role claim, so a tampered client cannot escalate."),
          node("controller", "Controller", "service", "implemented",
              List.of("Spring MVC"),
              "HTTP boundary. Speaks DTOs only.",
              "e.g. appointment/AppointmentController",
              "Controllers never see entities. Request validation happens at this boundary, and a GlobalExceptionHandler maps typed exceptions onto 400/401/403/404/409."),
          node("service", "Service", "service", "implemented",
              List.of("Spring", "@Transactional"),
              "Business rules and transaction boundaries.",
              "e.g. appointment/AppointmentService",
              "Where the booking rules live: appointments are validated against published weekly availability, and the lifecycle runs pending to accepted or rejected to completed or cancelled."),
          node("repository", "Repository", "data", "implemented",
              List.of("Spring Data JPA", "Hibernate 6"),
              "Scoped queries and persistence.",
              "e.g. appointment/AppointmentRepository",
              "Ownership-scoped queries and dashboard aggregates, tested directly against a real PostgreSQL instance."),
          node("postgres", "PostgreSQL 16", "data", "implemented",
              List.of("PostgreSQL 16", "Flyway", "pg_trgm"),
              "System of record. Schema owned by Flyway.",
              "backend/src/main/resources/db/migration — V1 to V6",
              "Flyway owns the schema and Hibernate runs with ddl-auto: validate, so the application will not start against a schema the migrations did not build."),
          node("unique-index", "Partial unique index", "data", "implemented",
              List.of("PostgreSQL"),
              "Makes double-booking impossible rather than unlikely.",
              null,
              "An application-level check reads then writes, and two concurrent requests can both pass the read. The database constraint cannot be raced."),
          node("prometheus", "Prometheus metrics", "observability", "implemented",
              List.of("Micrometer", "Spring Boot Actuator", "Prometheus"),
              "Application metrics on a dedicated management port.",
              null,
              "Exposed on port 9091, separate from the application port, so metrics are not reachable on the public surface."),
          node("ai-layer", "FastAPI AI layer", "external", "planned",
              List.of("FastAPI"),
              "Lawyer recommendations and case summarisation.",
              null,
              "Not built. Listed under Later on the repository roadmap. Nothing calls it and no code exists."),
          node("object-storage", "Object storage", "external", "planned",
              List.of(),
              "Document upload and retrieval.",
              null,
              "Not built. There is currently no upload path, no bucket and no storage integration."),
          node("login", "Login request", "client", "implemented",
              List.of(),
              "POST /api/auth/login with credentials.",
              null,
              "Registration is atomic and single-step for both clients and lawyers. On success the client receives a single 24-hour JWT; there is no refresh token."),
          node("client-request", "Authenticated request", "client", "implemented",
              List.of(),
              "POST /api/client/appointments with a bearer token.",
              null,
              "A booking request from a signed-in client. The client cannot assert its own role, because the token has no role claim to assert.")),
      List.of(
          new ArchitectureDto.Edge("e-fe-api", "frontend", "api", "REST over HTTPS", "implemented"),
          new ArchitectureDto.Edge("e-api-pg", "api", "postgres", "JDBC", "implemented"),
          new ArchitectureDto.Edge("e-api-prom", "api", "prometheus", "scrape :9091", "implemented"),
          new ArchitectureDto.Edge("e-api-ai", "api", "ai-layer", "not built", "planned"),
          new ArchitectureDto.Edge("e-api-storage", "api", "object-storage", "not built", "planned"),
          new ArchitectureDto.Edge("e-login-mw", "login", "middleware", "navigate", "implemented"),
          new ArchitectureDto.Edge("e-mw-filter", "middleware", "jwt-filter", "Bearer token", "implemented"),
          new ArchitectureDto.Edge("e-filter-rbac", "jwt-filter", "rbac", "authenticated", "implemented"),
          new ArchitectureDto.Edge("e-rbac-pg", "rbac", "postgres", "authorized query", "implemented"),
          new ArchitectureDto.Edge("e-req-controller", "client-request", "controller", "DTO in", "implemented"),
          new ArchitectureDto.Edge("e-controller-service", "controller", "service", "validated DTO", "implemented"),
          new ArchitectureDto.Edge("e-service-repo", "service", "repository", "@Transactional", "implemented"),
          new ArchitectureDto.Edge("e-repo-index", "repository", "unique-index", "insert", "implemented"),
          new ArchitectureDto.Edge("e-index-pg", "unique-index", "postgres", "commit or 409", "implemented")),
      List.of(
          new ArchitectureDto.View("system", "System",
              "The whole platform. Two side channels hang off the API — one shipped, two not yet built.",
              List.of(List.of("frontend"), List.of("api"), List.of("postgres")),
              new ArchitectureDto.Aside("api", List.of("prometheus", "ai-layer", "object-storage"))),
          new ArchitectureDto.View("auth", "Authentication",
              "Where a request proves who it is. The interesting decision is what the middleware deliberately does not do.",
              List.of(List.of("login"), List.of("middleware"), List.of("jwt-filter"),
                  List.of("rbac"), List.of("postgres")),
              null),
          new ArchitectureDto.View("booking", "Booking",
              "One appointment request through the layers. The last hop is a database constraint, not application code.",
              List.of(List.of("client-request"), List.of("controller"), List.of("service"),
                  List.of("repository"), List.of("unique-index"), List.of("postgres")),
              null)));

  private static final Map<String, ArchitectureDto> BY_PROJECT =
      Map.of(VAKILCONNECT.projectId(), VAKILCONNECT);

  public static Optional<ArchitectureDto> byProjectId(String projectId) {
    return Optional.ofNullable(BY_PROJECT.get(projectId));
  }

  public static List<String> availableProjectIds() {
    return List.copyOf(BY_PROJECT.keySet());
  }
}
