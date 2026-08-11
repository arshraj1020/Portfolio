package com.arshraj.portfolio.github;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Turns GitHub's week-nested calendar into a flat day list, and computes the
 * two streaks.
 *
 * Deliberately a pure function of its input, with no clock, no cache and no
 * HTTP: streak arithmetic has more edge cases than the rest of this
 * integration combined, and every one of them is cheap to test only while this
 * stays a plain calculation.
 *
 * WHY DATES ARE STRINGS UNTIL THE LAST MOMENT
 *
 * GitHub reports each day in the account's own timezone. Parsing to LocalDate
 * is safe — it carries no zone — but converting through an Instant or the
 * server's default zone would shift day boundaries and silently change both
 * streaks. Nothing here ever asks what time it is on the server.
 */
final class ContributionCalendar {

  private ContributionCalendar() {}

  /**
   * A day's level, mapped from GitHub's enum to 0-4.
   *
   * GitHub's own four shades, kept rather than re-derived from the count: the
   * thresholds are relative to the account's busiest day, so recomputing them
   * from counts would produce a grid that disagrees with github.com.
   */
  static int levelOf(String contributionLevel) {
    if (contributionLevel == null) return 0;
    return switch (contributionLevel) {
      case "FIRST_QUARTILE" -> 1;
      case "SECOND_QUARTILE" -> 2;
      case "THIRD_QUARTILE" -> 3;
      case "FOURTH_QUARTILE" -> 4;
      default -> 0; // NONE, and anything GitHub adds later.
    };
  }

  /** Every day GitHub returned, flattened and sorted oldest first. */
  static List<GitHubDto.ContributionDay> flatten(GitHubGraphQl.Calendar calendar) {
    if (calendar == null || calendar.weeks() == null) return List.of();

    List<GitHubDto.ContributionDay> days = new ArrayList<>();
    for (GitHubGraphQl.Week week : calendar.weeks()) {
      if (week == null || week.contributionDays() == null) continue;
      for (GitHubGraphQl.Day day : week.contributionDays()) {
        if (day == null || day.date() == null) continue;
        days.add(
            new GitHubDto.ContributionDay(
                day.date(), day.contributionCount(), levelOf(day.contributionLevel())));
      }
    }
    // GitHub returns weeks in order, but relying on that would make the streak
    // silently wrong if it ever stopped being true.
    days.sort(Comparator.comparing(GitHubDto.ContributionDay::date));
    return List.copyOf(days);
  }

  /**
   * The longest run of consecutive days with at least one contribution.
   *
   * Consecutiveness is checked by date, not by list position: a gap in the data
   * must break the streak rather than be counted through.
   */
  static int longestStreak(List<GitHubDto.ContributionDay> days) {
    int longest = 0;
    int run = 0;
    LocalDate previous = null;

    for (GitHubDto.ContributionDay day : days) {
      LocalDate date = LocalDate.parse(day.date());
      if (day.count() > 0) {
        run = (previous != null && previous.plusDays(1).equals(date)) ? run + 1 : 1;
        longest = Math.max(longest, run);
      } else {
        run = 0;
      }
      previous = date;
    }
    return longest;
  }

  /**
   * The run of active days ending now.
   *
   * TODAY DOES NOT BREAK THE STREAK.
   *
   * If the most recent day is empty it is skipped and counting starts from the
   * day before. The day is not over — a strict reading would report zero every
   * morning until the first push, which is both dispiriting and wrong about
   * what the number means. GitHub's own profile behaves this way.
   *
   * A gap of two or more days is a real break and does end the streak.
   */
  static int currentStreak(List<GitHubDto.ContributionDay> days) {
    if (days.isEmpty()) return 0;

    List<GitHubDto.ContributionDay> newestFirst = new ArrayList<>(days);
    newestFirst.sort(Comparator.comparing(GitHubDto.ContributionDay::date).reversed());

    int index = 0;
    // Only the single most recent day gets this grace.
    if (newestFirst.get(0).count() == 0) {
      index = 1;
    }

    int streak = 0;
    LocalDate expected = null;
    for (; index < newestFirst.size(); index++) {
      GitHubDto.ContributionDay day = newestFirst.get(index);
      LocalDate date = LocalDate.parse(day.date());

      if (day.count() == 0) break;
      if (expected != null && !expected.equals(date)) break; // a missing day in the data

      streak++;
      expected = date.minusDays(1);
    }
    return streak;
  }

  /**
   * Recomputed from the days rather than taken from GitHub's
   * `totalContributions`, so the number under the grid always equals the grid.
   * The two agree today; if GitHub ever changes which days it returns, a
   * disagreement would be invisible and this avoids it entirely.
   */
  static int total(List<GitHubDto.ContributionDay> days) {
    return days.stream().mapToInt(GitHubDto.ContributionDay::count).sum();
  }

  /**
   * Days with at least one contribution.
   *
   * Computed here, from the same list the grid renders, so the figure beside
   * the graph cannot drift from the graph. It was derived in the browser
   * before; moving it server-side means both sides read the same number.
   */
  static int activeDays(List<GitHubDto.ContributionDay> days) {
    return (int) days.stream().filter(d -> d.count() > 0).count();
  }
}
