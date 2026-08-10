package com.arshraj.portfolio.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import com.arshraj.portfolio.support.PostgresIntegrationTest;
import org.springframework.test.web.servlet.MockMvc;

/**
 * The recruiter summary is assembled from the project catalogue, so it needs
 * the database. Its competency evidence is the interesting assertion: it must
 * name real projects rather than a hardcoded list.
 */
@PostgresIntegrationTest
class RecruiterApiIT {

  @Autowired private MockMvc mvc;

  @Test
  void returnsIdentityAndOnlyConfiguredLinks() throws Exception {
    mvc.perform(get("/api/recruiter"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("Arsh Raj"))
        .andExpect(jsonPath("$.headline").value("Backend / AI Engineer"))
        .andExpect(jsonPath("$.links[?(@.label == 'GitHub')]").exists())
        .andExpect(jsonPath("$.links[?(@.label == 'Email')]").exists())
        // No résumé asset is published, so no résumé link may be advertised.
        .andExpect(jsonPath("$.links[?(@.label == 'Resume')]").doesNotExist());
  }

  @Test
  void derivesCompetencyEvidenceFromRealProjects() throws Exception {
    mvc.perform(get("/api/recruiter"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.competencies[0].group").value("Backend"))
        .andExpect(jsonPath("$.competencies[0].evidence[0]").value("VakilConnect"))
        // Every listed competency must be backed by at least one project.
        .andExpect(jsonPath("$.competencies[?(@.evidence.length() == 0)]").doesNotExist());
  }

  @Test
  void featuresThreeProjectsAndThreeDistinctHighlightCategories() throws Exception {
    mvc.perform(get("/api/recruiter"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.featuredProjects.length()").value(3))
        .andExpect(jsonPath("$.featuredProjects[0].id").value("vakilconnect"))
        .andExpect(jsonPath("$.engineeringHighlights.length()").value(3));
  }

  @Test
  void exposesNoRatingsOrScores() throws Exception {
    mvc.perform(get("/api/recruiter"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.competencies[0].level").doesNotExist())
        .andExpect(jsonPath("$.competencies[0].rating").doesNotExist())
        .andExpect(jsonPath("$.competencies[0].percent").doesNotExist());
  }
}
