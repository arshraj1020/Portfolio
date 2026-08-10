package com.arshraj.portfolio.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Environment-driven settings. Bound from the {@code portfolio.*} namespace so
 * origins are configuration rather than a constant compiled into the jar.
 */
@ConfigurationProperties(prefix = "portfolio")
public record PortfolioProperties(List<String> frontendOrigins) {

  public PortfolioProperties {
    frontendOrigins = frontendOrigins == null ? List.of() : List.copyOf(frontendOrigins);
  }
}
