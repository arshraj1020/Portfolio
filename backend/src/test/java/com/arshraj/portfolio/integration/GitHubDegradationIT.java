package com.arshraj.portfolio.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.arshraj.portfolio.support.PostgresIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/**
 * A GitHub outage must degrade one section, not the application.
 *
 * The whole context is booted with the GitHub base URL pointed at a port that
 * refuses connections. This is the strongest available statement of the
 * requirement: if any code path called GitHub during startup, or if a
 * third-party failure escaped as an unhandled exception, this test would not
 * merely fail — the context would never come up and every assertion below
 * would be unreachable.
 *
 * Nothing here contacts the real GitHub.
 */
@PostgresIntegrationTest
@TestPropertySource(
    properties = {
      // Port 1 is reserved and closed: connection refused, immediately, with no
      // dependency on the network or on a timeout elapsing.
      "portfolio.github.base-url=http://127.0.0.1:1",
      "portfolio.github.connect-timeout=1s",
      "portfolio.github.read-timeout=1s"
    })
class GitHubDegradationIT {

  @Autowired private MockMvc mvc;

  @Test
  void theApplicationStartsEvenThoughGitHubIsUnreachable() throws Exception {
    // Reaching this line at all is the assertion: the context started.
    mvc.perform(get("/api/health")).andExpect(status().isOk());
  }

  @Test
  void everyOtherEndpointKeepsWorking() throws Exception {
    mvc.perform(get("/api/projects")).andExpect(status().isOk());
    mvc.perform(get("/api/engineering")).andExpect(status().isOk());
    mvc.perform(get("/api/recruiter")).andExpect(status().isOk());
  }

  @Test
  void theGitHubEndpointReportsTheOutageInOurOwnEnvelope() throws Exception {
    mvc.perform(get("/api/github"))
        .andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.error").value("GITHUB_UNAVAILABLE"))
        .andExpect(jsonPath("$.message").value("GitHub could not be reached"))
        .andExpect(jsonPath("$.status").value(503))
        .andExpect(jsonPath("$.path").value("/api/github"));
  }
}
