package com.arshraj.portfolio.github;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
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
    RuntimeException failure;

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

  @Test
  void theSnapshotContainsNoTokenAndNoVanityMetrics() throws Exception {
    GitHubDto dto = fixture(GitHubTestData.TOKEN).service().snapshot();
    String json = new ObjectMapper().findAndRegisterModules().writeValueAsString(dto);

    assertThat(json).doesNotContain(GitHubTestData.TOKEN);
    assertThat(json).doesNotContain("ghp_");
    assertThat(json.toLowerCase()).doesNotContain("token");
    assertThat(json.toLowerCase()).doesNotContain("authorization");
    // followers/following are in GitHub's payload and deliberately not in ours.
    assertThat(json).doesNotContain("followers");
    assertThat(json).doesNotContain("following");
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
}
