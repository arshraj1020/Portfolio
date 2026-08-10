package com.arshraj.portfolio.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.arshraj.portfolio.controller.HealthController;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.servlet.config.annotation.CorsRegistry;

/**
 * CORS, which had no test at all before this phase.
 *
 * That gap mattered more than it looks. CORS is enforced by the browser, so a
 * misconfiguration is invisible to curl, invisible to every existing test, and
 * visible only as a failure in the deployed site — with a browser console
 * message that names the symptom rather than the cause.
 *
 * The header assertions below are the actual production contract: the
 * configured origin is echoed, an unlisted origin is refused, no wildcard is
 * ever emitted, and credentials are never allowed.
 */
@WebMvcTest(HealthController.class)
@ActiveProfiles("test")
class CorsConfigTest {

  private static final String ALLOWED = "https://arshraj.vercel.app";

  @Autowired private MockMvc mvc;

  @TestConfiguration
  static class Props {
    @Bean
    PortfolioProperties portfolioProperties() {
      return new PortfolioProperties(List.of(ALLOWED, "http://localhost:5173"));
    }
  }

  @Test
  void allowsTheConfiguredProductionOrigin() throws Exception {
    mvc.perform(get("/api/health").header(HttpHeaders.ORIGIN, ALLOWED))
        .andExpect(status().isOk())
        .andExpect(header().string("Access-Control-Allow-Origin", ALLOWED));
  }

  @Test
  void stillAllowsTheLocalDevServer() throws Exception {
    mvc.perform(get("/api/health").header(HttpHeaders.ORIGIN, "http://localhost:5173"))
        .andExpect(status().isOk())
        .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
  }

  @Test
  void refusesAnOriginThatIsNotConfigured() throws Exception {
    mvc.perform(get("/api/health").header(HttpHeaders.ORIGIN, "https://not-my-site.example"))
        .andExpect(status().isForbidden());
  }

  @Test
  void answersThePreflightForARealGetRequest() throws Exception {
    mvc.perform(
            options("/api/health")
                .header(HttpHeaders.ORIGIN, ALLOWED)
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
        .andExpect(status().isOk())
        .andExpect(header().string("Access-Control-Allow-Origin", ALLOWED));
  }

  @Test
  void neverEmitsAWildcardAndNeverAllowsCredentials() throws Exception {
    var response =
        mvc.perform(get("/api/health").header(HttpHeaders.ORIGIN, ALLOWED)).andReturn().getResponse();

    assertThat(response.getHeader("Access-Control-Allow-Origin")).isNotEqualTo("*");
    // Absent, not "false" — the header is only sent when credentials ARE
    // allowed, and this API has nothing to authenticate.
    assertThat(response.getHeader("Access-Control-Allow-Credentials")).isNull();
  }

  /**
   * The two configuration mistakes that produce a healthy-looking server and a
   * broken site. Both must stop startup instead.
   */
  @Test
  void refusesToStartWithNoOriginConfigured() {
    CorsConfig config = new CorsConfig(new PortfolioProperties(List.of()));

    assertThatThrownBy(() -> config.addCorsMappings(new CorsRegistry()))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("PORTFOLIO_FRONTEND_URL");
  }

  @Test
  void refusesToStartWithAWildcardOrigin() {
    CorsConfig config = new CorsConfig(new PortfolioProperties(List.of("*")));

    assertThatThrownBy(() -> config.addCorsMappings(new CorsRegistry()))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("Wildcard");
  }
}
