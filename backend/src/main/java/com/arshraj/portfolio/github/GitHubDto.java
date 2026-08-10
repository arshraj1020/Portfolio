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
 *  - contribution graph: GitHub exposes no public REST endpoint for it. It is
 *    only available through the authenticated GraphQL API or by scraping the
 *    profile HTML, and this project does neither. Absent rather than invented.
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
    List<Language> languages) {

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
}
