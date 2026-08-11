package com.arshraj.portfolio.github;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;

/**
 * What the portfolio needs from GitHub, and nothing else.
 *
 * Deliberately excluded:
 *  - followers / following: vanity metrics that tell a recruiter nothing about
 *    engineering, and the UI rule for this phase is to prioritise signal.
 *
 * `contributions` was previously excluded on the same grounds — GitHub exposes
 * no REST endpoint for the calendar. It is now fetched from the authenticated
 * GraphQL API, which is the only source that is neither scraping nor guesswork.
 * It stays NULLABLE: GraphQL requires a token, so a deployment without one gets
 * everything else and an honest "unavailable" for this. Null means "not
 * retrieved", never "no activity" — and `contributionsStatus` always says WHICH
 * kind of "not retrieved" it was, so the UI never has to guess.
 *
 * `languages` is a REAL statistic with an honest definition: how many
 * repositories have each language as their PRIMARY language. It is not a
 * percentage of bytes written — computing that would need one extra request
 * per repository, which the unauthenticated rate limit will not support.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record GitHubDto(
    String username,
    String profileUrl,
    Integer publicRepos,
    Instant fetchedAt,
    List<Repository> repositories,
    List<Language> languages,
    Contributions contributions,
    ContributionStatus contributionsStatus) {

  @JsonInclude(JsonInclude.Include.NON_NULL)
  public record Repository(
      String name,
      String description,
      String htmlUrl,
      String language,
      int stars,
      int forks,
      Instant updatedAt) {}

  /** `share` is the percentage of repositories, not of code. */
  public record Language(String name, int repoCount, int share) {}

  /**
   * The contribution calendar for GitHub's own "past year" window.
   *
   * `days` is every day in that window, oldest first, including empty ones —
   * the grid needs the gaps as much as the activity.
   */
  public record Contributions(
      int totalContributions,
      int currentStreak,
      int longestStreak,
      /** Days with at least one contribution. Derived from `days`, never sent separately. */
      int activeDays,
      List<ContributionDay> days) {}

  /**
   * `date` is a plain ISO date (yyyy-MM-dd) in the account's timezone, not a
   * timestamp. `level` is GitHub's own 0-4 intensity, kept rather than derived
   * from `count`, because the thresholds are relative to the account's busiest
   * day and re-deriving them would disagree with github.com.
   */
  public record ContributionDay(String date, int count, int level) {}
}
