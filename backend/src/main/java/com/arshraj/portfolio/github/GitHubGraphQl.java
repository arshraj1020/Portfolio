package com.arshraj.portfolio.github;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;

/**
 * The GraphQL contribution query and the shapes it returns.
 *
 * WHY GRAPHQL AT ALL
 *
 * The contribution calendar is the one thing GitHub does NOT publish over
 * REST. It exists in exactly two places: this API, and the profile page HTML.
 * Scraping the HTML was never an option, so the calendar was previously absent
 * — honestly labelled as such rather than approximated.
 *
 * WHAT THIS COSTS
 *
 * GraphQL is authenticated-only: no token, no calendar, 401. That makes it the
 * first part of the integration a credential is genuinely required for, so the
 * calendar degrades on its own rather than taking the section down with it.
 *
 * ONE query returns the whole year AND everything needed to compute both
 * streaks, so there is no second call and no pagination.
 */
public final class GitHubGraphQl {

  private GitHubGraphQl() {}

  /**
   * Exactly the fields used, and no more.
   *
   * `from`/`to` are omitted deliberately: with no range GitHub returns its own
   * "past year" window — the same one the profile page shows — which is what a
   * reader recognises. Supplying dates ourselves would risk quietly disagreeing
   * with github.com by a day at either end.
   */
  public static final String CONTRIBUTIONS_QUERY =
      """
      query($login: String!) {
        user(login: $login) {
          contributionsCollection {
            contributionCalendar {
              totalContributions
              weeks {
                contributionDays {
                  date
                  contributionCount
                  contributionLevel
                }
              }
            }
          }
        }
      }
      """;

  /** POST body. GraphQL is one endpoint and one verb; the query is the payload. */
  public record Request(String query, java.util.Map<String, Object> variables) {
    public static Request forUser(String login) {
      return new Request(CONTRIBUTIONS_QUERY, java.util.Map.of("login", login));
    }
  }

  /**
   * GraphQL answers 200 even when it fails, putting the failure in `errors`.
   * A caller that only checks the HTTP status will happily read `data: null`
   * as "this user has no contributions", so `errors` is part of the contract
   * here rather than an afterthought.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Response(Data data, List<Error> errors) {

    public boolean hasErrors() {
      return errors != null && !errors.isEmpty();
    }

    /** The first error TYPE only. GraphQL messages can echo back account detail. */
    public String firstErrorType() {
      if (!hasErrors()) return null;
      Error first = errors.get(0);
      return first.type() == null ? "UNKNOWN" : first.type();
    }

    public Calendar calendar() {
      if (data == null || data.user() == null) return null;
      User user = data.user();
      if (user.contributionsCollection() == null) return null;
      return user.contributionsCollection().contributionCalendar();
    }
  }

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Error(String type, String message) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Data(User user) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record User(ContributionsCollection contributionsCollection) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record ContributionsCollection(Calendar contributionCalendar) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Calendar(int totalContributions, List<Week> weeks) {}

  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Week(List<Day> contributionDays) {}

  /**
   * One day. `date` is a plain ISO date in the account's own timezone, which is
   * why streaks are computed from these strings rather than from an Instant —
   * converting to the server's clock would shift day boundaries and silently
   * change the answer.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record Day(String date, int contributionCount, String contributionLevel) {}
}
