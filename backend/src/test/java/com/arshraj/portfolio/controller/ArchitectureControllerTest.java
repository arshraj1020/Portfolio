package com.arshraj.portfolio.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.arshraj.portfolio.config.PortfolioProperties;
import com.arshraj.portfolio.service.ArchitectureService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ArchitectureController.class)
@Import(ArchitectureService.class)
@ActiveProfiles("test")
class ArchitectureControllerTest {

  @Autowired private MockMvc mvc;

  @TestConfiguration
  static class Props {
    @Bean
    PortfolioProperties portfolioProperties() {
      return new PortfolioProperties(List.of("http://localhost:5173"));
    }
  }

  @Test
  void returnsTheDocumentInTheShapeTheFrontendAlreadyRenders() throws Exception {
    mvc.perform(get("/api/architecture/vakilconnect"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.projectId").value("vakilconnect"))
        .andExpect(jsonPath("$.source").isNotEmpty())
        .andExpect(jsonPath("$.nodes.length()").value(15))
        .andExpect(jsonPath("$.edges.length()").value(14))
        .andExpect(jsonPath("$.views.length()").value(3))
        .andExpect(jsonPath("$.views[0].layers").isArray())
        .andExpect(jsonPath("$.views[0].aside.from").value("api"));
  }

  @Test
  void marksUnbuiltComponentsAsPlanned() throws Exception {
    mvc.perform(get("/api/architecture/vakilconnect"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.nodes[?(@.id == 'ai-layer')].status").value("planned"))
        .andExpect(jsonPath("$.nodes[?(@.id == 'object-storage')].status").value("planned"))
        .andExpect(jsonPath("$.nodes[?(@.id == 'postgres')].status").value("implemented"));
  }

  @Test
  void unknownProjectIsA404() throws Exception {
    mvc.perform(get("/api/architecture/not-documented"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.error").value("ARCHITECTURE_NOT_FOUND"));
  }
}
