package com.arshraj.portfolio.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.arshraj.portfolio.config.PortfolioProperties;
import com.arshraj.portfolio.service.EngineeringService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(EngineeringController.class)
@Import(EngineeringService.class)
@ActiveProfiles("test")
class EngineeringControllerTest {

  @Autowired private MockMvc mvc;

  @TestConfiguration
  static class Props {
    @Bean
    PortfolioProperties portfolioProperties() {
      return new PortfolioProperties(List.of("http://localhost:5173"));
    }
  }

  @Test
  void listsEveryEntryWithTheFullNarrative() throws Exception {
    mvc.perform(get("/api/engineering"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(7))
        .andExpect(jsonPath("$[0].id").isNotEmpty())
        .andExpect(jsonPath("$[0].summary").isNotEmpty())
        .andExpect(jsonPath("$[0].problem").isNotEmpty())
        .andExpect(jsonPath("$[0].investigation").isNotEmpty())
        .andExpect(jsonPath("$[0].decision").isNotEmpty())
        .andExpect(jsonPath("$[0].tradeoffs").isNotEmpty())
        .andExpect(jsonPath("$[0].result").isNotEmpty());
  }

  @Test
  void returnsASingleEntryById() throws Exception {
    mvc.perform(get("/api/engineering/observer-per-cell-heatmap"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.category").value("Performance"))
        .andExpect(jsonPath("$.title").value(org.hamcrest.Matchers.containsString("364")));
  }

  @Test
  void filtersByCategory() throws Exception {
    mvc.perform(get("/api/engineering").param("category", "Architecture"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].category").value("Architecture"));
  }

  @Test
  void unknownEntryIsA404InTheStandardEnvelope() throws Exception {
    mvc.perform(get("/api/engineering/no-such-entry"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.error").value("ENTRY_NOT_FOUND"))
        .andExpect(jsonPath("$.status").value(404))
        .andExpect(jsonPath("$.path").value("/api/engineering/no-such-entry"))
        .andExpect(jsonPath("$.trace").doesNotExist());
  }

  @Test
  void malformedIdIsRejectedBeforeLookup() throws Exception {
    mvc.perform(get("/api/engineering/NOT..A..SLUG"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error").value("VALIDATION_FAILED"));
  }
}
