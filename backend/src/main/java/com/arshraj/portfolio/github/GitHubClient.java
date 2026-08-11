package com.arshraj.portfolio.github;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

/**
 * The only class that talks to GitHub.
 *
 * Nothing here runs at startup: the client is injected already-configured and
 * then sits idle. If GitHub is down the application still boots, and only a
 * request to /api/github fails.
 *
 * Only the documented public REST API is used. No GraphQL, no undocumented
 * endpoints, no HTML scraping — which is why the contribution graph is absent
 * rather than approximated.
 */
@Component
public class GitHubClient {

  private static final Logger log = LoggerFactory.getLogger(GitHubClient.class);

  private final RestClient rest;
  private final GitHubProperties properties;

  public GitHubClient(RestClient gitHubRestClient, GitHubProperties properties) {
    this.rest = gitHubRestClient;
    this.properties = properties;
  }

  /** GET /users/{username} */
  public GitHubUser fetchUser() {
    return get("/users/" + properties.username(), GitHubUser.class);
  }

  /** GET /users/{username}/repos?sort=updated */
  public List<GitHubRepo> fetchRepositories() {
    GitHubRepo[] repos =
        get(
            "/users/"
                + properties.username()
                + "/repos?per_page="
                + properties.maxRepositories()
                + "&sort=updated&type=owner",
            GitHubRepo[].class);
    return repos == null ? List.of() : List.of(repos);
  }

  /**
   * POST /graphql — the contribution calendar.
   *
   * Returns null when no token is configured. GraphQL is authenticated-only, so
   * calling it without one buys a guaranteed 401; refusing to make the request
   * is both faster and more honest than discovering that from GitHub.
   *
   * The REST calls above still work without a token, which is the whole point:
   * a missing credential costs the calendar, not the section.
   */
  public GitHubGraphQl.Calendar fetchContributionCalendar() {
    if (!properties.hasToken()) {
      log.info("No GitHub token configured — contribution calendar unavailable (GraphQL requires auth)");
      return null;
    }

    GitHubGraphQl.Response response =
        post("/graphql", GitHubGraphQl.Request.forUser(properties.username()),
            GitHubGraphQl.Response.class);

    if (response == null) {
      throw new GitHubUnavailableException(
          "GITHUB_UNAVAILABLE", "GitHub returned an unusable response");
    }

    // GraphQL answers HTTP 200 on failure and puts the problem in `errors`.
    // Only the error TYPE is used; the message can echo back account detail and
    // is not ours to forward.
    if (response.hasErrors()) {
      String type = response.firstErrorType();
      log.warn("GitHub GraphQL returned an error of type {}", type);
      if ("NOT_FOUND".equals(type)) {
        throw new GitHubUnavailableException("GITHUB_USER_NOT_FOUND", "No such GitHub user");
      }
      if ("RATE_LIMITED".equals(type)) {
        throw new GitHubUnavailableException(
            "GITHUB_RATE_LIMITED", "GitHub rate limit reached, try again shortly");
      }
      throw new GitHubUnavailableException(
          "GITHUB_UNAVAILABLE", "GitHub is not responding normally");
    }

    return response.calendar();
  }

  private <T> T post(String path, Object body, Class<T> type) {
    try {
      return rest
          .post()
          .uri(path)
          .contentType(MediaType.APPLICATION_JSON)
          .body(body)
          .exchange(
              (request, response) -> {
                HttpStatusCode status = response.getStatusCode();
                if (status.is2xxSuccessful()) {
                  return response.bodyTo(type);
                }
                throw translate(status, response.getHeaders());
              });
    } catch (GitHubUnavailableException e) {
      throw e;
    } catch (ResourceAccessException e) {
      log.warn("GitHub GraphQL request failed at the transport layer: {}", e.getMessage());
      throw new GitHubUnavailableException("GITHUB_UNAVAILABLE", "GitHub could not be reached", e);
    } catch (RuntimeException e) {
      log.warn("GitHub GraphQL returned an unusable response: {}", e.getClass().getSimpleName());
      throw new GitHubUnavailableException(
          "GITHUB_UNAVAILABLE", "GitHub returned an unusable response", e);
    }
  }

  private <T> T get(String path, Class<T> type) {
    try {
      return rest
          .get()
          .uri(path)
          .exchange(
              (request, response) -> {
                HttpStatusCode status = response.getStatusCode();
                if (status.is2xxSuccessful()) {
                  return response.bodyTo(type);
                }
                throw translate(status, response.getHeaders());
              });
    } catch (GitHubUnavailableException e) {
      throw e;
    } catch (ResourceAccessException e) {
      // Connect timeout, read timeout, DNS failure, connection refused.
      log.warn("GitHub request failed at the transport layer: {}", e.getMessage());
      throw new GitHubUnavailableException("GITHUB_UNAVAILABLE", "GitHub could not be reached", e);
    } catch (RuntimeException e) {
      // Includes deserialisation failure on a malformed or unexpected body.
      log.warn("GitHub returned an unusable response: {}", e.getClass().getSimpleName());
      throw new GitHubUnavailableException(
          "GITHUB_UNAVAILABLE", "GitHub returned an unusable response", e);
    }
  }

  /**
   * Maps a GitHub status onto our own vocabulary.
   *
   * GitHub's response body is deliberately never read. It is not ours to
   * forward, it can contain rate-limit URLs and account detail, and the
   * frontend has no use for it.
   */
  private GitHubUnavailableException translate(HttpStatusCode status, HttpHeaders headers) {
    if (status.value() == 404) {
      return new GitHubUnavailableException("GITHUB_USER_NOT_FOUND", "No such GitHub user");
    }
    // Only GraphQL can produce this, and only for a bad, expired or revoked
    // token. Its own code, so the log names the cause instead of leaving
    // someone hunting a network fault that isn't there.
    if (status.value() == 401) {
      log.warn("GitHub rejected the configured token");
      return new GitHubUnavailableException(
          "GITHUB_AUTH_FAILED", "GitHub rejected the configured credentials");
    }
    // GitHub signals an exhausted limit with 403 or 429 AND a zero remaining
    // count; a plain 403 means something else (blocked, token revoked).
    boolean rateLimited =
        (status.value() == 403 || status.value() == 429)
            && "0".equals(headers.getFirst("X-RateLimit-Remaining"));
    if (rateLimited) {
      log.warn("GitHub rate limit exhausted");
      return new GitHubUnavailableException(
          "GITHUB_RATE_LIMITED", "GitHub rate limit reached, try again shortly");
    }
    log.warn("GitHub responded with status {}", status.value());
    return new GitHubUnavailableException("GITHUB_UNAVAILABLE", "GitHub is not responding normally");
  }

  /** Only the fields we use. Unknown properties are ignored by design. */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record GitHubUser(
      String login,
      @JsonProperty("html_url") String htmlUrl,
      @JsonProperty("public_repos") Integer publicRepos) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record GitHubRepo(
      String name,
      String description,
      @JsonProperty("html_url") String htmlUrl,
      String language,
      @JsonProperty("stargazers_count") int stargazersCount,
      @JsonProperty("forks_count") int forksCount,
      @JsonProperty("updated_at") Instant updatedAt,
      @JsonProperty("private") boolean isPrivate,
      boolean fork,
      boolean archived) {}
}
