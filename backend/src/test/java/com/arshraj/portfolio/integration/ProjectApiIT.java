package com.arshraj.portfolio.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import com.arshraj.portfolio.support.PostgresIntegrationTest;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Full stack against a real PostgreSQL: Flyway applies V1 and V2, Hibernate
 * validates the entities against the resulting schema, and the API is queried
 * end to end. If the migration and the entity ever disagree, the context fails
 * to start and this test is what catches it.
 */
@PostgresIntegrationTest
class ProjectApiIT {

  @Autowired private MockMvc mvc;

  @Test
  void listsTheSeededCatalogueInCuratedOrder() throws Exception {
    mvc.perform(get("/api/projects"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(5))
        .andExpect(jsonPath("$[0].id").value("vakilconnect"))
        .andExpect(jsonPath("$[0].domain").value("Backend"));
  }

  @Test
  void returnsOneProjectWithItsOrderedCollections() throws Exception {
    mvc.perform(get("/api/projects/vakilconnect"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.title").value("VakilConnect"))
        .andExpect(jsonPath("$.stack[0]").value("Java 21"))
        .andExpect(jsonPath("$.stack[4]").value("PostgreSQL 16"))
        .andExpect(jsonPath("$.highlights.length()").value(4))
        .andExpect(jsonPath("$.playground").value("vakilconnect"))
        .andExpect(jsonPath("$.architecture").value("vakilconnect"));
  }

  @Test
  void omitsAbsentOptionalFieldsRatherThanSendingNull() throws Exception {
    // The robot-imitation project has neither a repository nor a deployment.
    mvc.perform(get("/api/projects/robot-imitation-learning"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.github").doesNotExist())
        .andExpect(jsonPath("$.live").doesNotExist())
        .andExpect(jsonPath("$.playground").doesNotExist());
  }

  @Test
  void doesNotInventGitHubMetrics() throws Exception {
    mvc.perform(get("/api/projects/vakilconnect"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.stars").doesNotExist())
        .andExpect(jsonPath("$.forks").doesNotExist())
        .andExpect(jsonPath("$.languagePercentages").doesNotExist());
  }

  @Test
  void unknownProjectIsA404WithoutAStackTrace() throws Exception {
    mvc.perform(get("/api/projects/does-not-exist"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.error").value("PROJECT_NOT_FOUND"))
        .andExpect(jsonPath("$.status").value(404))
        .andExpect(jsonPath("$.trace").doesNotExist())
        .andExpect(jsonPath("$.exception").doesNotExist());
  }

  @Test
  void malformedProjectIdIsRejectedAsABadRequest() throws Exception {
    mvc.perform(get("/api/projects/..%2F..%2Fetc"))
        .andExpect(status().is4xxClientError());
  }
}
