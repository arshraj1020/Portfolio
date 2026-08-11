package com.arshraj.portfolio.github;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.arshraj.portfolio.config.PortfolioProperties;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * The HTTP contract of GET /api/github, including how failures are shaped.
 *
 * GlobalExceptionHandler is NOT imported: @WebMvcTest already registers
 * @RestControllerAdvice beans, and importing it again would put two copies of
 * the same advice in the context.
 */
@WebMvcTest(GitHubController.class)
@ActiveProfiles("test")
class GitHubControllerTest {

  @Autowired private MockMvc mvc;
  @Autowired private StubGitHubService service;

  /** Replaces the real service so no test in this class can reach the network. */
  static class StubGitHubService extends GitHubService {
    GitHubDto next;
    RuntimeException failure;

    StubGitHubService() {
      super(null, GitHubTestData.properties(GitHubTestData.TOKEN), Clock.systemUTC());
    }

    @Override
    public GitHubDto snapshot() {
      if (failure != null) throw failure;
      return next;
    }
  }

  @TestConfiguration
  static class Stubs {
    @Bean
    StubGitHubService gitHubService() {
      return new StubGitHubService();
    }

    @Bean
    PortfolioProperties portfolioProperties() {
      return new PortfolioProperties(List.of("http://localhost:5173"));
    }
  }

  @BeforeEach
  void reset() {
    service.failure = null;
    service.next =
        new GitHubDto(
            "arshraj1020",
            "https://github.com/arshraj1020",
            15,
            Instant.parse("2026-08-10T12:00:00Z"),
            List.of(
                new GitHubDto.Repository(
                    "vakil-connect",
                    "Legal consultation platform",
                    "https://github.com/arshraj1020/vakil-connect",
                    "Java",
                    3,
                    1,
                    Instant.parse("2026-07-01T10:00:00Z"))),
            List.of(new GitHubDto.Language("Java", 1, 100)),
            new GitHubDto.Contributions(
                7,
                2,
                5,
                2,
                List.of(
                    new GitHubDto.ContributionDay("2026-08-09", 3, 2),
                    new GitHubDto.ContributionDay("2026-08-10", 4, 3))),
            ContributionStatus.OK);
  }

  @Test
  void returnsTheSnapshot() throws Exception {
    mvc.perform(get("/api/github"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.username").value("arshraj1020"))
        .andExpect(jsonPath("$.publicRepos").value(15))
        .andExpect(jsonPath("$.repositories.length()").value(1))
        .andExpect(jsonPath("$.repositories[0].name").value("vakil-connect"))
        .andExpect(jsonPath("$.repositories[0].stars").value(3))
        .andExpect(jsonPath("$.languages[0].name").value("Java"))
        .andExpect(jsonPath("$.languages[0].share").value(100));
  }

  @Test
  void theResponseCannotContainTheToken() throws Exception {
    // The stub service is configured WITH a token, so this asserts the response
    // body is token-free by construction rather than by luck.
    String body =
        mvc.perform(get("/api/github")).andReturn().getResponse().getContentAsString();

    org.assertj.core.api.Assertions.assertThat(body).doesNotContain(GitHubTestData.TOKEN);
    org.assertj.core.api.Assertions.assertThat(body).doesNotContain("ghp_");
    org.assertj.core.api.Assertions.assertThat(body.toLowerCase()).doesNotContain("authorization");
  }

  @Test
  void servesTheRealContributionCalendarAndBothStreaks() throws Exception {
    // This test used to assert `$.contributions` did NOT exist, because the
    // calendar has no REST endpoint and inventing one was never acceptable.
    // It is now fetched from the authenticated GraphQL API, so the assertion is
    // reversed rather than deleted — the guarantee changed, the vigilance did
    // not.
    mvc.perform(get("/api/github"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.contributions.totalContributions").value(7))
        .andExpect(jsonPath("$.contributions.currentStreak").value(2))
        .andExpect(jsonPath("$.contributions.longestStreak").value(5))
        .andExpect(jsonPath("$.contributions.days.length()").value(2))
        .andExpect(jsonPath("$.contributions.days[0].date").value("2026-08-09"))
        .andExpect(jsonPath("$.contributions.days[0].count").value(3))
        .andExpect(jsonPath("$.contributions.days[0].level").value(2))
        .andExpect(jsonPath("$.contributions.activeDays").value(2))
        .andExpect(jsonPath("$.contributionsStatus").value("OK"));
  }

  @Test
  void omitsContributionsEntirelyWhenTheyCouldNotBeRetrieved() throws Exception {
    service.next =
        new GitHubDto(
            "arshraj1020", "https://github.com/arshraj1020", 15,
            Instant.parse("2026-08-10T12:00:00Z"), List.of(), List.of(), null,
            ContributionStatus.AUTH_FAILED);

    // Absent, NOT zeroed. An empty calendar with zero streaks is a different
    // claim — "a year of no activity" — and it would be untrue.
    mvc.perform(get("/api/github"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.contributions").doesNotExist())
        // ...but the REASON is always present, so the UI never has to guess
        // between "no token" and "token rejected" and pick the wrong message.
        .andExpect(jsonPath("$.contributionsStatus").value("AUTH_FAILED"));
  }

  @Test
  void stillOmitsTheVanityMetrics() throws Exception {
    mvc.perform(get("/api/github"))
        .andExpect(jsonPath("$.followers").doesNotExist())
        .andExpect(jsonPath("$.following").doesNotExist());
  }

  @Test
  void mapsAnUpstreamOutageTo503InTheStandardEnvelope() throws Exception {
    service.failure =
        new GitHubUnavailableException("GITHUB_UNAVAILABLE", "GitHub is not responding normally");

    mvc.perform(get("/api/github"))
        .andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.error").value("GITHUB_UNAVAILABLE"))
        .andExpect(jsonPath("$.status").value(503))
        .andExpect(jsonPath("$.path").value("/api/github"))
        .andExpect(jsonPath("$.timestamp").isNotEmpty());
  }

  @Test
  void mapsAnExhaustedRateLimitTo503WithItsOwnCode() throws Exception {
    service.failure =
        new GitHubUnavailableException("GITHUB_RATE_LIMITED", "GitHub rate limit reached, try again shortly");

    mvc.perform(get("/api/github"))
        .andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.error").value("GITHUB_RATE_LIMITED"));
  }

  @Test
  void mapsAnUnknownUserTo404() throws Exception {
    service.failure = new GitHubUnavailableException("GITHUB_USER_NOT_FOUND", "No such GitHub user");

    mvc.perform(get("/api/github"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.error").value("GITHUB_USER_NOT_FOUND"));
  }

  @Test
  void neverForwardsGitHubsOwnErrorDetailOrAStackTrace() throws Exception {
    service.failure =
        new GitHubUnavailableException(
            "GITHUB_UNAVAILABLE",
            "GitHub is not responding normally",
            new IllegalStateException("api.github.com said: secret upstream detail"));

    mvc.perform(get("/api/github"))
        .andExpect(status().isServiceUnavailable())
        .andExpect(content().string(not(containsString("secret upstream detail"))))
        .andExpect(content().string(not(containsString("IllegalStateException"))))
        .andExpect(content().string(not(containsString("com.arshraj"))));
  }
}
