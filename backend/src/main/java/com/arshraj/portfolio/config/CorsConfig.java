package com.arshraj.portfolio.config;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * CORS for the Vite dev server and, later, the deployed frontend.
 *
 * Origins come from configuration and are listed explicitly. A wildcard is not
 * used: it is incompatible with credentialed requests, and the moment this API
 * gains an authenticated endpoint a wildcard would have to be unwound anyway.
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

  private static final Logger log = LoggerFactory.getLogger(CorsConfig.class);

  private final PortfolioProperties properties;

  public CorsConfig(PortfolioProperties properties) {
    this.properties = properties;
  }

  @Override
  public void addCorsMappings(CorsRegistry registry) {
    List<String> origins = properties.frontendOrigins();

    // Checked here rather than trusted, because both mistakes below produce a
    // server that starts cleanly and answers curl perfectly, and fails only in
    // a browser — with an error that does not name the cause.
    if (origins.isEmpty()) {
      throw new IllegalStateException(
          "No CORS origins configured. Set PORTFOLIO_FRONTEND_URL to the frontend's "
              + "origin, e.g. https://arshraj.vercel.app");
    }
    if (origins.stream().anyMatch(o -> o.contains("*"))) {
      throw new IllegalStateException(
          "Wildcard CORS origins are not allowed. List each origin explicitly in "
              + "PORTFOLIO_FRONTEND_URL.");
    }

    // Visible at startup for the same reason the route list is: so a
    // misconfigured deploy is a glance at the log, not an investigation.
    log.info("CORS enabled for /api/** from {}", origins);

    registry
        .addMapping("/api/**")
        .allowedOrigins(origins.toArray(String[]::new))
        .allowedMethods("GET", "OPTIONS")
        .allowedHeaders("Content-Type", "Accept")
        .allowCredentials(false)
        .maxAge(3600);
  }
}
