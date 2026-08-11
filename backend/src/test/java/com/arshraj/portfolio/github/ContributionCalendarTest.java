package com.arshraj.portfolio.github;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Nested;

/**
 * Streak arithmetic.
 *
 * This is the part of the GitHub integration most likely to be quietly wrong,
 * and the part a reader will notice first — a streak that disagrees with
 * github.com by one day is worse than no streak at all, because it is a
 * confident number that cannot be trusted.
 *
 * Pure functions, no clock, no HTTP: every edge case below costs one line.
 */
class ContributionCalendarTest {

  /** Days ending on `lastDate`, one per element, oldest first. */
  private static List<GitHubDto.ContributionDay> series(String lastDate, int... counts) {
    LocalDate end = LocalDate.parse(lastDate);
    List<GitHubDto.ContributionDay> days = new ArrayList<>();
    for (int i = 0; i < counts.length; i++) {
      LocalDate date = end.minusDays(counts.length - 1L - i);
      days.add(new GitHubDto.ContributionDay(date.toString(), counts[i], counts[i] > 0 ? 2 : 0));
    }
    return days;
  }

  @Nested
  class LevelMapping {

    @Test
    void mapsGitHubsOwnQuartilesRatherThanRederivingThemFromCounts() {
      // The thresholds are relative to the account's busiest day, so a locally
      // computed level would disagree with the graph on github.com.
      assertThat(ContributionCalendar.levelOf("NONE")).isZero();
      assertThat(ContributionCalendar.levelOf("FIRST_QUARTILE")).isEqualTo(1);
      assertThat(ContributionCalendar.levelOf("SECOND_QUARTILE")).isEqualTo(2);
      assertThat(ContributionCalendar.levelOf("THIRD_QUARTILE")).isEqualTo(3);
      assertThat(ContributionCalendar.levelOf("FOURTH_QUARTILE")).isEqualTo(4);
    }

    @Test
    void treatsAnUnknownOrMissingLevelAsEmptyRatherThanThrowing() {
      // If GitHub adds a level, the grid should render a quiet day, not 500.
      assertThat(ContributionCalendar.levelOf("FIFTH_QUARTILE")).isZero();
      assertThat(ContributionCalendar.levelOf(null)).isZero();
    }
  }

  @Nested
  class Flattening {

    @Test
    void returnsAnEmptyListForAnAbsentOrEmptyCalendar() {
      assertThat(ContributionCalendar.flatten(null)).isEmpty();
      assertThat(ContributionCalendar.flatten(new GitHubGraphQl.Calendar(0, null))).isEmpty();
      assertThat(ContributionCalendar.flatten(new GitHubGraphQl.Calendar(0, List.of()))).isEmpty();
    }

    @Test
    void flattensWeeksIntoDaysInChronologicalOrder() {
      GitHubGraphQl.Calendar calendar =
          new GitHubGraphQl.Calendar(
              6,
              List.of(
                  new GitHubGraphQl.Week(
                      List.of(
                          new GitHubGraphQl.Day("2026-08-03", 1, "FIRST_QUARTILE"),
                          new GitHubGraphQl.Day("2026-08-04", 2, "SECOND_QUARTILE"))),
                  new GitHubGraphQl.Week(
                      List.of(new GitHubGraphQl.Day("2026-08-05", 3, "THIRD_QUARTILE")))));

      List<GitHubDto.ContributionDay> days = ContributionCalendar.flatten(calendar);

      assertThat(days).extracting(GitHubDto.ContributionDay::date)
          .containsExactly("2026-08-03", "2026-08-04", "2026-08-05");
      assertThat(days).extracting(GitHubDto.ContributionDay::count).containsExactly(1, 2, 3);
      assertThat(days).extracting(GitHubDto.ContributionDay::level).containsExactly(1, 2, 3);
    }

    @Test
    void sortsRatherThanTrustingTheOrderItWasGiven() {
      GitHubGraphQl.Calendar calendar =
          new GitHubGraphQl.Calendar(
              2,
              List.of(
                  new GitHubGraphQl.Week(List.of(new GitHubGraphQl.Day("2026-08-09", 1, "NONE"))),
                  new GitHubGraphQl.Week(List.of(new GitHubGraphQl.Day("2026-08-01", 1, "NONE")))));

      // GitHub does return weeks in order. Relying on it would make the streak
      // silently wrong the day that stopped being true.
      assertThat(ContributionCalendar.flatten(calendar))
          .extracting(GitHubDto.ContributionDay::date)
          .containsExactly("2026-08-01", "2026-08-09");
    }

    @Test
    void skipsMalformedEntriesInsteadOfFailingTheWholeSection() {
      GitHubGraphQl.Calendar calendar =
          new GitHubGraphQl.Calendar(
              1,
              java.util.Arrays.asList(
                  null,
                  new GitHubGraphQl.Week(null),
                  new GitHubGraphQl.Week(
                      java.util.Arrays.asList(
                          null,
                          new GitHubGraphQl.Day(null, 5, "NONE"),
                          new GitHubGraphQl.Day("2026-08-01", 1, "FIRST_QUARTILE")))));

      assertThat(ContributionCalendar.flatten(calendar))
          .extracting(GitHubDto.ContributionDay::date)
          .containsExactly("2026-08-01");
    }
  }

  @Nested
  class LongestStreak {

    @Test
    void isZeroForNoDataAndForAYearOfSilence() {
      assertThat(ContributionCalendar.longestStreak(List.of())).isZero();
      assertThat(ContributionCalendar.longestStreak(series("2026-08-10", 0, 0, 0, 0))).isZero();
    }

    @Test
    void countsTheLongestRunNotTheLastOne() {
      // 3-day run, gap, 2-day run. The answer is the longest, not the newest.
      assertThat(ContributionCalendar.longestStreak(series("2026-08-10", 1, 1, 1, 0, 1, 1)))
          .isEqualTo(3);
    }

    @Test
    void countsARunThatFillsTheEntireWindow() {
      assertThat(ContributionCalendar.longestStreak(series("2026-08-10", 1, 1, 1, 1, 1)))
          .isEqualTo(5);
    }

    @Test
    void breaksOnAMissingDayEvenWhenBothSidesAreActive() {
      // A hole in the DATA is not a continuous streak. Counting by list
      // position instead of by date would report 4 here.
      List<GitHubDto.ContributionDay> withHole =
          List.of(
              new GitHubDto.ContributionDay("2026-08-01", 1, 1),
              new GitHubDto.ContributionDay("2026-08-02", 1, 1),
              // 2026-08-03 absent
              new GitHubDto.ContributionDay("2026-08-04", 1, 1),
              new GitHubDto.ContributionDay("2026-08-05", 1, 1));

      assertThat(ContributionCalendar.longestStreak(withHole)).isEqualTo(2);
    }
  }

  @Nested
  class CurrentStreak {

    @Test
    void isZeroForNoData() {
      assertThat(ContributionCalendar.currentStreak(List.of())).isZero();
    }

    @Test
    void countsBackFromTheMostRecentActiveDay() {
      assertThat(ContributionCalendar.currentStreak(series("2026-08-10", 0, 1, 1, 1, 1)))
          .isEqualTo(4);
    }

    @Test
    void anEmptyTodayDoesNotBreakTheStreak() {
      // THE RULE: the day is not over. A strict reading would report 0 every
      // morning until the first push — a number that resets at midnight reads
      // as broken rather than as accurate.
      assertThat(ContributionCalendar.currentStreak(series("2026-08-10", 1, 1, 1, 0)))
          .isEqualTo(3);
    }

    @Test
    void twoEmptyDaysDoEndTheStreak() {
      // The grace is for TODAY only. Yesterday and today both empty is a real
      // break, and pretending otherwise would make the number meaningless.
      assertThat(ContributionCalendar.currentStreak(series("2026-08-10", 1, 1, 1, 0, 0))).isZero();
    }

    @Test
    void isZeroWhenNothingHasHappenedAtAll() {
      assertThat(ContributionCalendar.currentStreak(series("2026-08-10", 0, 0, 0))).isZero();
    }

    @Test
    void countsASingleActiveDayAsOne() {
      assertThat(ContributionCalendar.currentStreak(series("2026-08-10", 0, 0, 1))).isEqualTo(1);
    }

    @Test
    void stopsAtAGapInTheDataRatherThanCountingThroughIt() {
      List<GitHubDto.ContributionDay> withHole =
          List.of(
              new GitHubDto.ContributionDay("2026-08-01", 1, 1),
              new GitHubDto.ContributionDay("2026-08-02", 1, 1),
              // 2026-08-03 absent
              new GitHubDto.ContributionDay("2026-08-04", 1, 1));

      assertThat(ContributionCalendar.currentStreak(withHole)).isEqualTo(1);
    }

    @Test
    void neverExceedsTheLongestStreak() {
      // A property, not an example: if this can be violated, one of the two
      // calculations is wrong.
      List<GitHubDto.ContributionDay> days = series("2026-08-10", 1, 1, 0, 1, 1, 1, 1, 0);
      assertThat(ContributionCalendar.currentStreak(days))
          .isLessThanOrEqualTo(ContributionCalendar.longestStreak(days));
    }
  }

  @Nested
  class Total {

    @Test
    void countsActiveDaysNotTotalDays() {
      // 1, 2, 3, 0, 4 -> four days had activity, five days exist.
      assertThat(ContributionCalendar.activeDays(series("2026-08-10", 1, 2, 3, 0, 4))).isEqualTo(4);
      assertThat(ContributionCalendar.activeDays(series("2026-08-10", 0, 0, 0))).isZero();
      assertThat(ContributionCalendar.activeDays(List.of())).isZero();
    }

    @Test
    void sumsTheDaysItWasGiven() {
      assertThat(ContributionCalendar.total(series("2026-08-10", 1, 2, 3, 0, 4))).isEqualTo(10);
      assertThat(ContributionCalendar.total(List.of())).isZero();
    }

    @Test
    void matchesGitHubsOwnTotalForARealCalendar() {
      GitHubGraphQl.Calendar calendar =
          new GitHubGraphQl.Calendar(
              7,
              List.of(
                  new GitHubGraphQl.Week(
                      List.of(
                          new GitHubGraphQl.Day("2026-08-03", 3, "THIRD_QUARTILE"),
                          new GitHubGraphQl.Day("2026-08-04", 0, "NONE"),
                          new GitHubGraphQl.Day("2026-08-05", 4, "FOURTH_QUARTILE")))));

      // Recomputed rather than copied, so the number under the grid always
      // equals the grid. Here it agrees with GitHub's own figure.
      assertThat(ContributionCalendar.total(ContributionCalendar.flatten(calendar)))
          .isEqualTo(calendar.totalContributions());
    }
  }
}
