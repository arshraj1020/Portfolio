package com.arshraj.portfolio.github;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

/**
 * Caching and shaping, with the network replaced by a counting fake.
 *
 * Time is injected, so TTL behaviour is asserted deterministically instead of
 * with Thread.sleep — a sleeping test is a slow test that still flakes.
 */
class GitHubServiceTest {

  private static final Instant T0 = Instant.parse("2026-08-10T12:00:00Z");

  /** A Clock the test moves by hand. */
  private static final class MutableClock extends Clock {
    private Instant now = T0;

    @Override public ZoneId getZone() { return ZoneId.of("UTC"); }
    @Override public Clock withZone(ZoneId zone) { return this; }
    @Override public Instant instant() { return now; }

    void advance(Duration by) { now = now.plus(by); }
  }

  /** Counts calls and can be told to fail. Never opens a socket. */
  private static final class FakeClient extends GitHubClient {
    private final ObjectMapper mapper = new ObjectMapper();
    int userCalls;
    int repoCalls;
    int calendarCalls;
    RuntimeException failure;
    RuntimeException calendarFailure;
    GitHubGraphQl.Calendar calendar;

    FakeClient(GitHubProperties properties) {
      super(RestClient.builder().build(), properties);
    }

    @Override
    public GitHubUser fetchUser() {
      userCalls++;
      if (failure != null) throw failure;
      return read(GitHubTestData.USER_JSON, GitHubUser.class);
    }

    @Override
    public List<GitHubRepo> fetchRepositories() {
      repoCalls++;
      if (failure != null) throw failure;
      return List.of(read(GitHubTestData.REPOS_JSON, GitHubRepo[].class));
    }

    /**
     * Overridden even though it returns null by default.
     *
     * The inherited implementation asks whether a token is configured, and this
     * fixture DOES configure one in some tests — which would send a real
     * GraphQL request to github.com from a unit test. Explicit beats inherited
     * where the inherited behaviour is "make a network call".
     */
    @Override
    public GitHubGraphQl.Calendar fetchContributionCalendar() {
      calendarCalls++;
      if (calendarFailure != null) throw calendarFailure;
      if (failure != null) throw failure;
      return calendar;
    }

    private <T> T read(String json, Class<T> type) {
      try {
        return mapper.findAndRegisterModules().readValue(json, type);
      } catch (Exception e) {
        throw new IllegalStateException(e);
      }
    }
  }

  private record Fixture(GitHubService service, FakeClient client, MutableClock clock) {}

  private Fixture fixture(String token) {
    GitHubProperties properties = GitHubTestData.properties(token);
    FakeClient client = new FakeClient(properties);
    MutableClock clock = new MutableClock();
    return new Fixture(new GitHubService(client, properties, clock), client, clock);
  }

  @Test
  void mapsGitHubOntoTheWireContract() {
    GitHubDto dto = fixture(null).service().snapshot();

    assertThat(dto.username()).isEqualTo("arshraj1020");
    assertThat(dto.profileUrl()).isEqualTo("https://github.com/arshraj1020");
    assertThat(dto.publicRepos()).isEqualTo(15);
    assertThat(dto.fetchedAt()).isEqualTo(T0);

    GitHubDto.Repository first = dto.repositories().get(0);
    assertThat(first.name()).isEqualTo("vakil-connect");
    assertThat(first.stars()).isEqualTo(3);
    assertThat(first.forks()).isEqualTo(1);
    assertThat(first.updatedAt()).isEqualTo(Instant.parse("2026-07-01T10:00:00Z"));
  }

  @Test
  void neverPublishesAPrivateOrForkedRepository() {
    GitHubDto dto = fixture(GitHubTestData.TOKEN).service().snapshot();

    assertThat(dto.repositories()).extracting(GitHubDto.Repository::name)
        .doesNotContain("secret-work", "a-fork-of-someone-elses-work");
    // A token widens what GitHub returns, so the filter — not the absence of a
    // token — is what keeps private work private.
    assertThat(dto.repositories()).hasSize(4);
  }

  @Test
  void sortsByMostRecentlyUpdated() {
    GitHubDto dto = fixture(null).service().snapshot();

    assertThat(dto.repositories()).extracting(GitHubDto.Repository::name)
        .containsExactly(
            "vakil-connect",
            "road-incident-detection-system",
            "multiple-disease-prediction",
            "no-language-here");
  }

  @Test
  void normalisesABlankDescriptionToAbsentRatherThanEmpty() {
    GitHubDto dto = fixture(null).service().snapshot();

    // Both null and "   " must render as "no description", never as a blank
    // line pretending to be content.
    assertThat(dto.repositories())
        .filteredOn(r -> r.name().equals("road-incident-detection-system"))
        .allSatisfy(r -> assertThat(r.description()).isNull());
    assertThat(dto.repositories())
        .filteredOn(r -> r.name().equals("multiple-disease-prediction"))
        .allSatisfy(r -> assertThat(r.description()).isNull());
  }

  @Test
  void derivesLanguageSharesFromPrimaryLanguageCountsOnly() {
    GitHubDto dto = fixture(null).service().snapshot();

    // Three classified repositories survive the filter: 2 Python, 1 Java.
    // The unclassified one is excluded from the denominator rather than
    // counted as an unnamed slice.
    assertThat(dto.languages()).extracting(GitHubDto.Language::name).containsExactly("Python", "Java");
    assertThat(dto.languages().get(0).repoCount()).isEqualTo(2);
    assertThat(dto.languages().get(0).share()).isEqualTo(67);
    assertThat(dto.languages().get(1).repoCount()).isEqualTo(1);
    assertThat(dto.languages().get(1).share()).isEqualTo(33);
  }

  @Test
  void servesTheCachedSnapshotUntilTheTtlExpires() {
    Fixture f = fixture(null);

    f.service().snapshot();
    f.service().snapshot();
    f.clock().advance(Duration.ofMinutes(14));
    f.service().snapshot();

    // Three portfolio visits, one pair of upstream calls: this is what keeps
    // the 60 requests/hour unauthenticated limit irrelevant.
    assertThat(f.client().userCalls).isEqualTo(1);
    assertThat(f.client().repoCalls).isEqualTo(1);
  }

  @Test
  void refetchesOnceTheTtlHasPassed() {
    Fixture f = fixture(null);

    f.service().snapshot();
    f.clock().advance(Duration.ofMinutes(15).plusSeconds(1));
    GitHubDto refreshed = f.service().snapshot();

    assertThat(f.client().userCalls).isEqualTo(2);
    assertThat(refreshed.fetchedAt()).isEqualTo(T0.plus(Duration.ofMinutes(15).plusSeconds(1)));
  }

  @Test
  void doesNotServeAStaleSnapshotWhenTheRefreshFails() {
    Fixture f = fixture(null);
    f.service().snapshot();

    f.clock().advance(Duration.ofHours(1));
    f.client().failure = new GitHubUnavailableException("GITHUB_UNAVAILABLE", "down");

    // Silently returning hour-old data labelled with a fresh timestamp would be
    // exactly the kind of confident-but-wrong display this project refuses.
    assertThatThrownBy(() -> f.service().snapshot())
        .isInstanceOf(GitHubUnavailableException.class);
  }

  /**
   * Field names a credential could hide behind. Lowercased for comparison.
   *
   * The guarantee is about the SHAPE of the wire contract — that no such field
   * exists at all — rather than about the characters that happen to appear in
   * the serialized text.
   */
  private static final Set<String> CREDENTIAL_FIELDS =
      Set.of(
          "token",
          "accesstoken",
          "githubtoken",
          "authorization",
          "bearer",
          "secret",
          "password",
          "credential",
          "apikey");

  /** Walks the whole tree, collecting every field name and every text value. */
  private static void collect(JsonNode node, Set<String> fields, List<String> values) {
    if (node.isObject()) {
      Iterator<Map.Entry<String, JsonNode>> entries = node.fields();
      while (entries.hasNext()) {
        Map.Entry<String, JsonNode> entry = entries.next();
        fields.add(entry.getKey().toLowerCase(Locale.ROOT));
        collect(entry.getValue(), fields, values);
      }
    } else if (node.isArray()) {
      for (JsonNode child : node) {
        collect(child, fields, values);
      }
    } else if (node.isTextual()) {
      values.add(node.asText());
    }
  }

  @Test
  void theSnapshotContainsNoTokenAndNoVanityMetrics() throws Exception {
    GitHubDto dto = fixture(GitHubTestData.TOKEN).service().snapshot();
    ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();
    String json = mapper.writeValueAsString(dto);

    Set<String> fields = new LinkedHashSet<>();
    List<String> values = new ArrayList<>();
    collect(mapper.readTree(json), fields, values);

    /*
     * WHY THIS PARSES INSTEAD OF SCANNING THE STRING
     *
     * This assertion used to be `json.toLowerCase()).doesNotContain("token")`,
     * and it started failing the moment the DTO gained a legitimate
     * `contributionsStatus` whose value is the enum constant NO_TOKEN. The
     * substring "token" was never the thing worth guarding — a field NAMED
     * token, or a VALUE equal to the credential, is.
     *
     * The old check was both too strict (any English word containing "token"
     * broke it) and too loose (a token embedded in a longer string would have
     * passed if the word "token" never appeared beside it).
     */

    // 1. No credential-shaped field anywhere in the tree, at any depth.
    assertThat(fields).doesNotContainAnyElementsOf(CREDENTIAL_FIELDS);

    // 2. No value is, or embeds, the token this snapshot was built with.
    //    The fixture DOES configure one, so this is a live check rather than a
    //    vacuous one.
    assertThat(values).noneMatch(value -> value.contains(GitHubTestData.TOKEN));

    // 3. Belt and braces on the raw text for GitHub's real credential formats,
    //    which would leak even if they appeared somewhere unexpected.
    assertThat(json).doesNotContain("ghp_", "github_pat_");

    // 4. Vanity metrics stay out of the contract — as fields, not as letters.
    assertThat(fields).doesNotContain("followers", "following");

    // 5. The field that broke the old assertion is legitimate and expected.
    //    Read from the DTO rather than hardcoded, so this documents the
    //    near-miss without pinning the test to one particular status.
    assertThat(dto.contributionsStatus()).isNotNull();
    assertThat(fields).contains("contributionsstatus");
    assertThat(values).contains(dto.contributionsStatus().name());
  }

  @Test
  void constructingTheServiceContactsNothing() {
    Fixture f = fixture(null);

    // The cache is populated lazily on the first request, so a GitHub outage
    // can never prevent the application from starting.
    assertThat(f.client().userCalls).isZero();
    assertThat(f.client().repoCalls).isZero();
  }

  @Test
  void invalidateForcesTheNextRequestToRefetch() {
    Fixture f = fixture(null);
    f.service().snapshot();

    f.service().invalidate();
    f.service().snapshot();

    assertThat(f.client().userCalls).isEqualTo(2);
  }

  @Test
  void omitsContributionsEntirelyWhenTheCalendarIsUnavailable() {
    Fixture f = fixture(null);
    f.client().calendar = null;

    GitHubDto dto = f.service().snapshot();

    // Null, not an empty Contributions. Zero streaks and an empty grid look
    // exactly like a year of no activity, which is a different — and untrue —
    // statement. The repositories above still loaded, so a missing token costs
    // the calendar and not the section.
    assertThat(dto.contributions()).isNull();
    assertThat(dto.contributionsStatus()).isEqualTo(ContributionStatus.NO_TOKEN);
    assertThat(dto.repositories()).isNotEmpty();
  }

  /**
   * THE BUG THIS PHASE FIXED.
   *
   * A GraphQL failure used to propagate out of load(), so the WHOLE endpoint
   * returned 503 — repositories, languages and counts all vanished because a
   * separate, optional call had failed. They were already fetched and sitting
   * in memory. A third party's failure must cost exactly the part that depends
   * on it.
   */
  @Test
  void aFailedCalendarNeverTakesTheRestOfTheSnapshotWithIt() {
    for (var scenario :
        List.of(
            Map.entry("GITHUB_AUTH_FAILED", ContributionStatus.AUTH_FAILED),
            Map.entry("GITHUB_RATE_LIMITED", ContributionStatus.RATE_LIMITED),
            Map.entry("GITHUB_UNAVAILABLE", ContributionStatus.UNAVAILABLE))) {

      Fixture f = fixture(GitHubTestData.TOKEN);
      f.client().calendarFailure =
          new GitHubUnavailableException(scenario.getKey(), "upstream said no");

      GitHubDto dto = f.service().snapshot();

      assertThat(dto.contributions()).as(scenario.getKey()).isNull();
      assertThat(dto.contributionsStatus()).isEqualTo(scenario.getValue());
      // The REST half is untouched.
      assertThat(dto.repositories()).as(scenario.getKey()).isNotEmpty();
      assertThat(dto.publicRepos()).isEqualTo(15);
      assertThat(dto.languages()).isNotEmpty();
    }
  }

  @Test
  void distinguishesARejectedTokenFromAMissingOne() {
    // These read identically as `contributions: null`, and the UI told a user
    // with a working token to configure a token because of it.
    Fixture missing = fixture(null);
    assertThat(missing.service().snapshot().contributionsStatus())
        .isEqualTo(ContributionStatus.NO_TOKEN);

    Fixture rejected = fixture(GitHubTestData.TOKEN);
    rejected.client().calendarFailure =
        new GitHubUnavailableException("GITHUB_AUTH_FAILED", "bad credentials");
    assertThat(rejected.service().snapshot().contributionsStatus())
        .isEqualTo(ContributionStatus.AUTH_FAILED);
  }

  @Test
  void retriesADegradedSnapshotSoonerThanItRefreshesAGoodOne() {
    Fixture f = fixture(GitHubTestData.TOKEN);
    f.client().calendarFailure =
        new GitHubUnavailableException("GITHUB_UNAVAILABLE", "down");

    f.service().snapshot();
    f.clock().advance(Duration.ofMinutes(2));
    f.service().snapshot();

    // Caching a failure for the full 15 minutes means fixing a token and then
    // waiting a quarter of an hour to find out whether it worked — long enough
    // that people conclude the fix failed.
    assertThat(f.client().userCalls).isEqualTo(2);
  }

  @Test
  void attachesTheCalendarWithBothStreaksWhenItIsAvailable() {
    Fixture f = fixture(GitHubTestData.TOKEN);
    f.client().calendar =
        new GitHubGraphQl.Calendar(
            6,
            List.of(
                new GitHubGraphQl.Week(
                    List.of(
                        new GitHubGraphQl.Day("2026-08-06", 1, "FIRST_QUARTILE"),
                        new GitHubGraphQl.Day("2026-08-07", 2, "SECOND_QUARTILE"),
                        new GitHubGraphQl.Day("2026-08-08", 3, "THIRD_QUARTILE"),
                        new GitHubGraphQl.Day("2026-08-09", 0, "NONE")))));

    GitHubDto.Contributions contributions = f.service().snapshot().contributions();

    assertThat(contributions).isNotNull();
    assertThat(contributions.totalContributions()).isEqualTo(6);
    assertThat(contributions.activeDays()).isEqualTo(3);
    assertThat(contributions.days()).hasSize(4);
    // An empty most-recent day does not break the streak.
    assertThat(contributions.currentStreak()).isEqualTo(3);
    assertThat(contributions.longestStreak()).isEqualTo(3);
  }

  @Test
  void treatsAnEmptyCalendarAsUnavailableRatherThanAsSilence() {
    Fixture f = fixture(GitHubTestData.TOKEN);
    f.client().calendar = new GitHubGraphQl.Calendar(0, List.of());

    GitHubDto dto = f.service().snapshot();
    assertThat(dto.contributions()).isNull();
    // A real account with no activity still returns 365 zero-count days, so an
    // empty list means the payload was not what we asked for.
    assertThat(dto.contributionsStatus()).isEqualTo(ContributionStatus.UNAVAILABLE);
  }

  @Test
  void fetchesTheCalendarOncePerCacheWindowLikeEverythingElse() {
    Fixture f = fixture(GitHubTestData.TOKEN);
    f.client().calendar = new GitHubGraphQl.Calendar(1,
        List.of(new GitHubGraphQl.Week(List.of(new GitHubGraphQl.Day("2026-08-09", 1, "NONE")))));

    f.service().snapshot();
    f.service().snapshot();
    f.clock().advance(Duration.ofMinutes(14));
    f.service().snapshot();

    // GraphQL costs a point against a 5000/hr budget. One call per 15 minutes
    // keeps that irrelevant, exactly as it does for the REST calls.
    assertThat(f.client().calendarCalls).isEqualTo(1);
  }

  @Test
  void theTokenStaysOutOfTheResponseEvenWithTheCalendarAttached() throws Exception {
    Fixture f = fixture(GitHubTestData.TOKEN);
    f.client().calendar = new GitHubGraphQl.Calendar(1,
        List.of(new GitHubGraphQl.Week(List.of(new GitHubGraphQl.Day("2026-08-09", 1, "NONE")))));

    String json =
        new ObjectMapper().findAndRegisterModules().writeValueAsString(f.service().snapshot());

    assertThat(json).contains("contributions");
    assertThat(json).doesNotContain(GitHubTestData.TOKEN);
    assertThat(json).doesNotContain("ghp_");
    assertThat(json.toLowerCase()).doesNotContain("authorization");
    // The GraphQL query itself must not travel to the browser either.
    assertThat(json).doesNotContain("contributionsCollection");
  }
}
