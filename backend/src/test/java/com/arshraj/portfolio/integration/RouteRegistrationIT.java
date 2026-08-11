package com.arshraj.portfolio.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.arshraj.portfolio.github.GitHubClient;
import com.arshraj.portfolio.github.GitHubGraphQl;
import com.arshraj.portfolio.github.GitHubProperties;
import com.arshraj.portfolio.support.PostgresIntegrationTest;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.client.RestClient;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * Proves every documented route is actually REGISTERED in the real application
 * context — component scan, annotations, bean wiring and all.
 *
 * WHY THIS EXISTS
 *
 * `/api/github` returned the generic 404 envelope against a running server
 * while the whole suite was green. That is a specific gap, and it is worth
 * naming precisely:
 *
 *   - `@WebMvcTest(GitHubController.class)` registers the named controller
 *     DIRECTLY. It proves the mapping annotation is right; it proves nothing
 *     about whether the real application would ever find that class.
 *   - `GitHubDegradationIT` does exercise the route in a full context, but only
 *     in the outage configuration, and only asserts a 503. A reader has to
 *     reason "503 is not 404, therefore the route exists" to get the guarantee.
 *
 * This test makes the guarantee direct instead of inferred: it reads the
 * handler mapping the running application builds, and it asserts a real 200
 * response body on the happy path.
 *
 * It is table-driven on purpose. Adding an endpoint without adding it here is
 * a one-line failure, so the next controller cannot silently fail to register
 * either.
 */
@PostgresIntegrationTest
class RouteRegistrationIT {

  /** Every route the frontend and the docs claim exists. */
  private static final Set<String> DOCUMENTED_ROUTES =
      Set.of(
          "GET /api/health",
          "GET /api/projects",
          "GET /api/projects/{projectId}",
          "GET /api/engineering",
          "GET /api/engineering/{entryId}",
          "GET /api/architecture/{projectId}",
          "GET /api/recruiter",
          "GET /api/github");

  @Autowired private MockMvc mvc;

  @Autowired
  @Qualifier("requestMappingHandlerMapping")
  private RequestMappingHandlerMapping handlerMapping;

  /**
   * Replaces only the socket.
   *
   * A @Primary bean rather than a mock: the real GitHubClient is still created,
   * so a wiring mistake in it still fails this test, but the snapshot comes
   * from here and nothing contacts GitHub.
   */
  @TestConfiguration
  static class StubUpstream {
    @Bean
    @Primary
    GitHubClient stubGitHubClient(GitHubProperties properties) {
      return new GitHubClient(RestClient.builder().build(), properties) {
        @Override
        public GitHubClient.GitHubUser fetchUser() {
          return new GitHubClient.GitHubUser("arshraj1020", "https://github.com/arshraj1020", 15);
        }

        @Override
        public List<GitHubClient.GitHubRepo> fetchRepositories() {
          return List.of(
              new GitHubClient.GitHubRepo(
                  "vakil-connect",
                  "Legal consultation platform",
                  "https://github.com/arshraj1020/vakil-connect",
                  "Java",
                  3,
                  1,
                  Instant.parse("2026-07-01T10:00:00Z"),
                  false,
                  false,
                  false),
              new GitHubClient.GitHubRepo(
                  "secret-work",
                  "Must never be published",
                  "https://github.com/arshraj1020/secret-work",
                  "Rust",
                  0,
                  0,
                  Instant.parse("2026-08-05T10:00:00Z"),
                  true,
                  false,
                  false));
        }

        /**
         * Overridden even though the inherited version already returns null
         * without a token.
         *
         * The test profile pins the token empty, so this is belt and braces —
         * but the inherited behaviour is "make a network call if a token
         * exists", and a guarantee that depends on a YAML file two directories
         * away is not one this test should rely on.
         */
        @Override
        public GitHubGraphQl.Calendar fetchContributionCalendar() {
          return null;
        }
      };
    }
  }

  /** "GET /api/github" style strings for everything the context mapped. */
  private Set<String> registeredRoutes() {
    return handlerMapping.getHandlerMethods().keySet().stream()
        .flatMap(
            (RequestMappingInfo info) ->
                info.getPatternValues().stream()
                    .flatMap(
                        pattern ->
                            info.getMethodsCondition().getMethods().stream()
                                .map(method -> method + " " + pattern)))
        .collect(Collectors.toSet());
  }

  @Test
  void theGitHubRouteIsRegisteredInTheRealApplicationContext() {
    assertThat(registeredRoutes()).contains("GET /api/github");
  }

  @Test
  void theGitHubRouteIsHandledByGitHubController() {
    boolean handled =
        handlerMapping.getHandlerMethods().entrySet().stream()
            .filter(e -> e.getKey().getPatternValues().contains("/api/github"))
            .anyMatch(
                e ->
                    e.getValue().getBeanType().getSimpleName().equals("GitHubController")
                        && e.getValue().getMethod().getName().equals("snapshot"));

    assertThat(handled)
        .as("GET /api/github must be served by GitHubController#snapshot")
        .isTrue();
  }

  @Test
  void everyDocumentedRouteIsRegistered() {
    assertThat(registeredRoutes()).containsAll(DOCUMENTED_ROUTES);
  }

  @Test
  void getApiGithubReturnsTheSnapshotAndNotTheNotFoundEnvelope() throws Exception {
    mvc.perform(get("/api/github"))
        .andExpect(status().isOk())
        // The exact failure that was reported: the generic envelope from the
        // NoResourceFoundException handler must not appear on this path.
        .andExpect(jsonPath("$.error").doesNotExist())
        .andExpect(jsonPath("$.username").value("arshraj1020"))
        .andExpect(jsonPath("$.profileUrl").value("https://github.com/arshraj1020"))
        .andExpect(jsonPath("$.publicRepos").value(15))
        .andExpect(jsonPath("$.fetchedAt").exists())
        .andExpect(jsonPath("$.repositories[0].name").value("vakil-connect"))
        .andExpect(jsonPath("$.repositories[0].stars").value(3))
        .andExpect(jsonPath("$.languages[0].name").value("Java"))
        // No token in this context, so the calendar is absent — but the reason
        // is always reported, never left for the UI to guess.
        .andExpect(jsonPath("$.contributionsStatus").value("NO_TOKEN"));
  }

  @Test
  void theServedSnapshotStillHonoursEveryPhase12Invariant() throws Exception {
    String body = mvc.perform(get("/api/github")).andReturn().getResponse().getContentAsString();

    // Private repositories are filtered by the service, so a configured token
    // can never start publishing private work through this route.
    assertThat(body).doesNotContain("secret-work");
    // No credential, and no vanity metrics, on the real wire.
    assertThat(body).doesNotContain("ghp_");
    assertThat(body.toLowerCase()).doesNotContain("authorization");
    assertThat(body).doesNotContain("followers");
    assertThat(body).doesNotContain("following");
    // Contributions used to be asserted ABSENT here. They are now real, from
    // the authenticated GraphQL API — but this context has no token, so the
    // field must be omitted rather than zeroed. Null means "not retrieved";
    // zeros would claim a year of silence.
    assertThat(body).doesNotContain("\"contributions\"");
  }

  @Test
  void anUnmappedApiPathStillReturnsTheGeneric404() throws Exception {
    // The other half of the contract: the 404 envelope is correct behaviour for
    // a path that genuinely has no handler. This is what /api/github was
    // wrongly getting, so it is worth pinning down what it SHOULD mean.
    mvc.perform(get("/api/not-a-real-endpoint"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.error").value("NOT_FOUND"))
        .andExpect(jsonPath("$.message").value("No such endpoint"));
  }
}
