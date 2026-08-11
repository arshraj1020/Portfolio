package com.arshraj.portfolio.github;

import java.time.Clock;
import java.time.Duration;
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

    // A degraded snapshot is cached for a MINUTE, not fifteen. Otherwise
    // fixing a token means waiting a quarter of an hour to find out whether it
    // worked, which is long enough that people conclude the fix failed.
    Duration ttl =
        fresh.contributionsStatus() == ContributionStatus.OK
                || fresh.contributionsStatus() == ContributionStatus.NO_TOKEN
            ? properties.cacheTtl()
            : Duration.ofMinutes(1);

    cache.set(new Cached(fresh, now.plus(ttl)));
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
    Contributions contributions = loadContributions();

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
        languageBreakdown(visible),
        contributions.value(),
        contributions.status());
  }

  private record Contributions(GitHubDto.Contributions value, ContributionStatus status) {}

  /**
   * The calendar, or the reason there isn't one.
   *
   * THE BUG THIS FIXES
   *
   * The GraphQL failure used to propagate straight out of load(), so an expired
   * token or a GitHub blip returned 503 for the WHOLE endpoint — repositories,
   * languages and counts all disappeared because a separate, optional call had
   * failed. The REST data was sitting right there, already fetched.
   *
   * A third party's failure now costs exactly the part that depends on it.
   */
  private Contributions loadContributions() {
    GitHubGraphQl.Calendar calendar;
    try {
      calendar = client.fetchContributionCalendar();
    } catch (GitHubUnavailableException e) {
      ContributionStatus status =
          switch (e.getCode()) {
            case "GITHUB_AUTH_FAILED" -> ContributionStatus.AUTH_FAILED;
            case "GITHUB_RATE_LIMITED" -> ContributionStatus.RATE_LIMITED;
            default -> ContributionStatus.UNAVAILABLE;
          };
      log.warn("Contribution calendar unavailable: {}", status);
      return new Contributions(null, status);
    }

    // Null means the client did not even try, because no token is configured.
    if (calendar == null) {
      return new Contributions(null, ContributionStatus.NO_TOKEN);
    }

    List<GitHubDto.ContributionDay> days = ContributionCalendar.flatten(calendar);
    if (days.isEmpty()) {
      // A real account with no activity still returns 365 zero-count days, so
      // an empty list means the payload was not what we asked for.
      log.warn("GitHub returned a contribution calendar with no days");
      return new Contributions(null, ContributionStatus.UNAVAILABLE);
    }

    return new Contributions(
        new GitHubDto.Contributions(
            ContributionCalendar.total(days),
            ContributionCalendar.currentStreak(days),
            ContributionCalendar.longestStreak(days),
            ContributionCalendar.activeDays(days),
            days),
        ContributionStatus.OK);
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
