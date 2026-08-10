package com.arshraj.portfolio.config;

import org.springframework.context.annotation.Bean;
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

  private final PortfolioProperties properties;

  public CorsConfig(PortfolioProperties properties) {
    this.properties = properties;
  }

  @Override
  public void addCorsMappings(CorsRegistry registry) {
    registry
        .addMapping("/api/**")
        .allowedOrigins(properties.frontendOrigins().toArray(String[]::new))
        .allowedMethods("GET", "OPTIONS")
        .allowedHeaders("Content-Type", "Accept")
        .allowCredentials(false)
        .maxAge(3600);
  }
}
