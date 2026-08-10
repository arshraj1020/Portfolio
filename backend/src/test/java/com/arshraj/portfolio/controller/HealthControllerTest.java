package com.arshraj.portfolio.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.arshraj.portfolio.config.PortfolioProperties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Web slice: no database, no Flyway. */
@WebMvcTest(HealthController.class)
@ActiveProfiles("test")
class HealthControllerTest {

  @Autowired private MockMvc mvc;

  @TestConfiguration
  static class Props {
    @Bean
    PortfolioProperties portfolioProperties() {
      return new PortfolioProperties(java.util.List.of("http://localhost:5173"));
    }
  }

  @Test
  void reportsUp() throws Exception {
    mvc.perform(get("/api/health"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("UP"));
  }

  @Test
  void exposesNothingBeyondStatus() throws Exception {
    mvc.perform(get("/api/health"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$.diskSpace").doesNotExist())
        .andExpect(jsonPath("$.db").doesNotExist());
  }
}
