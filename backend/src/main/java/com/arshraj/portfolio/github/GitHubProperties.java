package com.arshraj.portfolio.github;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * GitHub integration settings.
 *
 * The token is optional: every endpoint used here is public and works
 * unauthenticated at 60 requests/hour, which the cache keeps us far below. A
 * token raises that to 5000 and is read from the environment only — it is
 * never returned in a response and never logged.
 */
@ConfigurationProperties(prefix = "portfolio.github")
public record GitHubProperties(
    String username,
    String token,
    String baseUrl,
    Duration cacheTtl,
    Duration connectTimeout,
    Duration readTimeout,
    int maxRepositories) {

  public GitHubProperties {
    baseUrl = (baseUrl == null || baseUrl.isBlank()) ? "https://api.github.com" : baseUrl;
    cacheTtl = cacheTtl == null ? Duration.ofMinutes(15) : cacheTtl;
    connectTimeout = connectTimeout == null ? Duration.ofSeconds(3) : connectTimeout;
    readTimeout = readTimeout == null ? Duration.ofSeconds(5) : readTimeout;
    maxRepositories = maxRepositories <= 0 ? 12 : maxRepositories;
  }

  public boolean hasToken() {
    return token != null && !token.isBlank();
  }
}
