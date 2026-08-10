package com.arshraj.portfolio.github;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Builds the one RestClient that is allowed to talk to GitHub.
 *
 * RestClient ships with spring-web in Boot 3.2+, so two GET requests cost no
 * new dependency. WebClient would drag in the whole reactive stack; Feign and
 * OkHttp would add a library to save perhaps ten lines.
 *
 * The header work lives in {@link #applyDefaults} rather than inline so a test
 * can bind MockRestServiceServer to a builder and still exercise the exact
 * headers production sends — including the Authorization header, which is the
 * thing most worth proving.
 */
@Configuration
public class GitHubClientConfig {

  private static final Logger log = LoggerFactory.getLogger(GitHubClientConfig.class);

  @Bean
  public RestClient gitHubRestClient(GitHubProperties properties) {
    // Bounded on both ends: a hung GitHub must never hold a portfolio request
    // open indefinitely, and must never exhaust the servlet thread pool.
    SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout((int) properties.connectTimeout().toMillis());
    factory.setReadTimeout((int) properties.readTimeout().toMillis());

    log.info(
        "GitHub client configured for user {} {}",
        properties.username(),
        properties.hasToken() ? "with an access token" : "without a token (60 req/hr)");

    return applyDefaults(RestClient.builder().requestFactory(factory), properties).build();
  }

  /** Base URL, GitHub's required headers, and the token if one is configured. */
  public static RestClient.Builder applyDefaults(
      RestClient.Builder builder, GitHubProperties properties) {
    builder =
        builder
            .baseUrl(properties.baseUrl())
            .defaultHeader(HttpHeaders.ACCEPT, "application/vnd.github+json")
            .defaultHeader("X-GitHub-Api-Version", "2022-11-28")
            .defaultHeader(HttpHeaders.USER_AGENT, "arshraj-portfolio");

    if (properties.hasToken()) {
      // The token travels exactly one direction: backend -> GitHub. It is never
      // logged, never returned, and never reaches the browser.
      builder = builder.defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + properties.token());
    }
    return builder;
  }
}
