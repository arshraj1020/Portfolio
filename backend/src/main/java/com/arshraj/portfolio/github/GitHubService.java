package com.arshraj.portfolio.github;

import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Caches and shapes the GitHub snapshot.
 *
 * CACHING DECISION
 *
 * A single in-memory snapshot behind an AtomicReference, with a TTL. No Caffeine,
 * no @EnableCaching, no Redis, no database table — the cache holds exactly one
 * value for the whole application, so a cache abstraction would be more code
 * than the thing it abstracts.
 *
 *   browser refresh -> backend -> cached snapshot if fresh -> GitHub only on expiry
 *
 * The consequence worth stating: two requests arriving after expiry can both
 * call GitHub. That is a duplicate request, not a correctness problem, and
 * locking to prevent it would cost more than the occasional extra call. If the
 * refresh fails, the previous snapshot is NOT served as if it were current —
 * a stale-but-plausible portfolio is exactly what this project refuses to be.
 */
@Service
public class GitHubService {

  private static final Logger log = LoggerFactory.getLogger(GitHubService.class);

  private final GitHubClient client;
  private final GitHubProperties properties;
  private final Clock clock;

  private final AtomicReference<Cached> cache = new AtomicReference<>();

  public GitHubService(GitHubClient client, GitHubProperties properties, Clock clock) {
    this.client = client;
    this.properties = properties;
    this.clock = clock;
  }

  private record Cached(GitHubDto snapshot, Instant expiresAt) {}

  public GitHubDto snapshot() {
    Instant now = clock.instant();
    Cached current = cache.get();

    if (current != null && now.isBefore(current.expiresAt())) {
      return current.snapshot();
    }

    GitHubDto fresh = load();
    cache.set(new Cached(fresh, now.plus(properties.cacheTtl())));
    return fresh;
  }

  /** Test/ops hook: drop the snapshot so the next call refetches. */
  public void invalidate() {
    cache.set(null);
  }

  private GitHubDto load() {
    log.debug("Refreshing GitHub snapshot for {}", properties.username());

    GitHubClient.GitHubUser user = client.fetchUser();
    List<GitHubClient.GitHubRepo> repos = client.fetchRepositories();

    List<GitHubClient.GitHubRepo> visible =
        repos.stream()
            // Private repositories can only appear if a token is configured.
            // They are never published, regardless.
            .filter(r -> !r.isPrivate())
            .filter(r -> !r.fork())
            .sorted(
                Comparator.comparing(
                    GitHubClient.GitHubRepo::updatedAt,
                    Comparator.nullsLast(Comparator.<Instant>reverseOrder())))
            .toList();

    return new GitHubDto(
        user.login(),
        user.htmlUrl(),
        user.publicRepos(),
        clock.instant(),
        visible.stream()
            .map(
                r ->
                    new GitHubDto.Repository(
                        r.name(),
                        blankToNull(r.description()),
                        r.htmlUrl(),
                        r.language(),
                        r.stargazersCount(),
                        r.forksCount(),
                        r.updatedAt()))
            .toList(),
        languageBreakdown(visible));
  }

  /**
   * Repositories grouped by primary language, largest group first.
   *
   * `share` is a percentage OF REPOSITORIES, not of bytes written. Computing a
   * byte-accurate breakdown needs GET /repos/{owner}/{repo}/languages per
   * repository, which would multiply the request count by the size of the
   * account and exhaust the unauthenticated rate limit. The honest smaller
   * statistic is preferred over an expensive one.
   */
  private List<GitHubDto.Language> languageBreakdown(List<GitHubClient.GitHubRepo> repos) {
    Map<String, Integer> counts = new LinkedHashMap<>();
    for (GitHubClient.GitHubRepo repo : repos) {
      if (repo.language() != null && !repo.language().isBlank()) {
        counts.merge(repo.language(), 1, Integer::sum);
      }
    }

    int classified = counts.values().stream().mapToInt(Integer::intValue).sum();
    if (classified == 0) {
      return List.of();
    }

    return counts.entrySet().stream()
        .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
        .map(
            e ->
                new GitHubDto.Language(
                    e.getKey(), e.getValue(), Math.round(e.getValue() * 100f / classified)))
        .toList();
  }

  private static String blankToNull(String value) {
    return (value == null || value.isBlank()) ? null : value;
  }
}
