package com.arshraj.portfolio.github;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.headerDoesNotExist;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * The GitHub client, against a mocked transport.
 *
 * No test in this class reaches the real GitHub. A suite that depends on a
 * third party's availability and rate limit is not a test suite.
 */
class GitHubClientTest {

  private MockRestServiceServer server;

  /** Builds the client exactly as production does, minus the socket. */
  private GitHubClient clientWith(String token) {
    GitHubProperties properties = GitHubTestData.properties(token);
    RestClient.Builder builder = RestClient.builder();
    // bindTo installs the mock request factory first; applyDefaults then adds
    // the same base URL and headers production uses, so the assertions below
    // are about real production behaviour.
    this.server = MockRestServiceServer.bindTo(builder).build();
    RestClient rest = GitHubClientConfig.applyDefaults(builder, properties).build();
    return new GitHubClient(rest, properties);
  }

  @Test
  void callsTheDocumentedPublicRestEndpoints() {
    GitHubClient client = clientWith(null);

    server
        .expect(requestTo("https://api.github.com/users/arshraj1020"))
        .andExpect(method(HttpMethod.GET))
        .andRespond(withSuccess(GitHubTestData.USER_JSON, MediaType.APPLICATION_JSON));
    server
        .expect(
            requestTo(
                "https://api.github.com/users/arshraj1020/repos?per_page=12&sort=updated&type=owner"))
        .andRespond(withSuccess(GitHubTestData.REPOS_JSON, MediaType.APPLICATION_JSON));

    GitHubClient.GitHubUser user = client.fetchUser();
    List<GitHubClient.GitHubRepo> repos = client.fetchRepositories();

    assertThat(user.login()).isEqualTo("arshraj1020");
    assertThat(user.publicRepos()).isEqualTo(15);
    assertThat(repos).hasSize(6);
    server.verify();
  }

  @Test
  void sendsNoAuthorizationHeaderWhenNoTokenIsConfigured() {
    GitHubClient client = clientWith(null);

    server
        .expect(requestTo("https://api.github.com/users/arshraj1020"))
        .andExpect(headerDoesNotExist(HttpHeaders.AUTHORIZATION))
        .andRespond(withSuccess(GitHubTestData.USER_JSON, MediaType.APPLICATION_JSON));

    client.fetchUser();
    server.verify();
  }

  @Test
  void sendsTheTokenOnlyToGitHubAndOnlyAsABearerHeader() {
    GitHubClient client = clientWith(GitHubTestData.TOKEN);

    server
        .expect(requestTo("https://api.github.com/users/arshraj1020"))
        .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer " + GitHubTestData.TOKEN))
        .andRespond(withSuccess(GitHubTestData.USER_JSON, MediaType.APPLICATION_JSON));

    client.fetchUser();
    server.verify();
  }

  @Test
  void translatesA404IntoOurOwnUserNotFoundCode() {
    GitHubClient client = clientWith(null);
    server
        .expect(requestTo("https://api.github.com/users/arshraj1020"))
        .andRespond(
            withStatus(HttpStatus.NOT_FOUND)
                .body("{\"message\":\"Not Found\",\"documentation_url\":\"https://docs.github.com\"}")
                .contentType(MediaType.APPLICATION_JSON));

    assertThatThrownBy(client::fetchUser)
        .isInstanceOf(GitHubUnavailableException.class)
        .extracting(e -> ((GitHubUnavailableException) e).getCode())
        .isEqualTo("GITHUB_USER_NOT_FOUND");
  }

  @Test
  void distinguishesAnExhaustedRateLimitFromAnOrdinaryForbidden() {
    GitHubClient rateLimited = clientWith(null);
    server
        .expect(requestTo("https://api.github.com/users/arshraj1020"))
        .andRespond(
            withStatus(HttpStatus.FORBIDDEN)
                .header("X-RateLimit-Remaining", "0")
                .body("{\"message\":\"API rate limit exceeded\"}")
                .contentType(MediaType.APPLICATION_JSON));

    assertThatThrownBy(rateLimited::fetchUser)
        .isInstanceOf(GitHubUnavailableException.class)
        .extracting(e -> ((GitHubUnavailableException) e).getCode())
        .isEqualTo("GITHUB_RATE_LIMITED");

    // A 403 with quota remaining is NOT a rate limit; calling it one would send
    // the frontend a message that tells the user to wait for nothing.
    GitHubClient forbidden = clientWith(null);
    server
        .expect(requestTo("https://api.github.com/users/arshraj1020"))
        .andRespond(
            withStatus(HttpStatus.FORBIDDEN)
                .header("X-RateLimit-Remaining", "58")
                .body("{\"message\":\"Forbidden\"}")
                .contentType(MediaType.APPLICATION_JSON));

    assertThatThrownBy(forbidden::fetchUser)
        .extracting(e -> ((GitHubUnavailableException) e).getCode())
        .isEqualTo("GITHUB_UNAVAILABLE");
  }

  @Test
  void neverCarriesGitHubsResponseBodyOutOfTheClient() {
    GitHubClient client = clientWith(null);
    server
        .expect(requestTo("https://api.github.com/users/arshraj1020"))
        .andRespond(
            withStatus(HttpStatus.INTERNAL_SERVER_ERROR)
                .body("{\"message\":\"internal upstream detail\",\"trace\":\"github-internal\"}")
                .contentType(MediaType.APPLICATION_JSON));

    assertThatThrownBy(client::fetchUser)
        .isInstanceOf(GitHubUnavailableException.class)
        .hasMessage("GitHub is not responding normally")
        .hasMessageNotContaining("internal upstream detail")
        .hasMessageNotContaining("github-internal");
  }

  @Test
  void treatsAnUnusableBodyAsUnavailableRatherThanEmptyData() {
    GitHubClient client = clientWith(null);
    server
        .expect(requestTo("https://api.github.com/users/arshraj1020"))
        .andRespond(withSuccess("<html>not json</html>", MediaType.APPLICATION_JSON));

    // The alternative — swallowing it and returning null — would render an
    // empty but confident-looking GitHub section. Absent beats wrong.
    assertThatThrownBy(client::fetchUser)
        .isInstanceOf(GitHubUnavailableException.class)
        .extracting(e -> ((GitHubUnavailableException) e).getCode())
        .isEqualTo("GITHUB_UNAVAILABLE");
  }

  @Test
  void constructingTheClientMakesNoRequest() {
    clientWith(GitHubTestData.TOKEN);
    // No expectations were set, and verify() passes only if nothing was sent —
    // which is what keeps a GitHub outage from breaking application startup.
    server.verify();
  }

  // ---------------------------------------------------------------- GraphQL

  @Test
  void doesNotEvenAttemptGraphQlWithoutAToken() {
    GitHubClient client = clientWith(null);

    // GraphQL is authenticated-only, so calling it unauthenticated buys a
    // guaranteed 401. Not making the request is faster and more honest than
    // learning that from GitHub. verify() passes only if nothing was sent.
    assertThat(client.fetchContributionCalendar()).isNull();
    server.verify();
  }

  @Test
  void postsTheContributionQueryToTheGraphQlEndpointWithTheToken() {
    GitHubClient client = clientWith(GitHubTestData.TOKEN);

    server
        .expect(requestTo("https://api.github.com/graphql"))
        .andExpect(method(HttpMethod.POST))
        .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer " + GitHubTestData.TOKEN))
        .andExpect(jsonPath("$.query").value(containsString("contributionCalendar")))
        .andExpect(jsonPath("$.query").value(containsString("contributionLevel")))
        .andExpect(jsonPath("$.variables.login").value("arshraj1020"))
        .andRespond(withSuccess(GitHubTestData.CALENDAR_JSON, MediaType.APPLICATION_JSON));

    GitHubGraphQl.Calendar calendar = client.fetchContributionCalendar();

    assertThat(calendar).isNotNull();
    assertThat(calendar.totalContributions()).isEqualTo(9);
    assertThat(calendar.weeks()).hasSize(2);
    server.verify();
  }

  @Test
  void treatsAGraphQlErrorPayloadAsAFailureDespiteTheHttp200() {
    GitHubClient client = clientWith(GitHubTestData.TOKEN);

    // GraphQL answers 200 and puts the problem in `errors`. A caller that only
    // checks the status reads `data: null` as "this user has no contributions",
    // which is a silent, plausible lie.
    server
        .expect(requestTo("https://api.github.com/graphql"))
        .andRespond(
            withSuccess(
                "{\"data\":null,\"errors\":[{\"type\":\"NOT_FOUND\",\"message\":\"Could not resolve to a User\"}]}",
                MediaType.APPLICATION_JSON));

    assertThatThrownBy(client::fetchContributionCalendar)
        .isInstanceOf(GitHubUnavailableException.class)
        .extracting(e -> ((GitHubUnavailableException) e).getCode())
        .isEqualTo("GITHUB_USER_NOT_FOUND");
  }

  @Test
  void mapsAGraphQlRateLimitErrorOntoItsOwnCode() {
    GitHubClient client = clientWith(GitHubTestData.TOKEN);
    server
        .expect(requestTo("https://api.github.com/graphql"))
        .andRespond(
            withSuccess(
                "{\"data\":null,\"errors\":[{\"type\":\"RATE_LIMITED\",\"message\":\"limit\"}]}",
                MediaType.APPLICATION_JSON));

    assertThatThrownBy(client::fetchContributionCalendar)
        .extracting(e -> ((GitHubUnavailableException) e).getCode())
        .isEqualTo("GITHUB_RATE_LIMITED");
  }

  @Test
  void neverForwardsAGraphQlErrorMessage() {
    GitHubClient client = clientWith(GitHubTestData.TOKEN);
    server
        .expect(requestTo("https://api.github.com/graphql"))
        .andRespond(
            withSuccess(
                "{\"data\":null,\"errors\":[{\"type\":\"FORBIDDEN\",\"message\":\"token lacks scope read:user for account 12345\"}]}",
                MediaType.APPLICATION_JSON));

    // Only the error TYPE is used. GraphQL messages can echo back account
    // detail and scope names, and they are not ours to forward.
    assertThatThrownBy(client::fetchContributionCalendar)
        .hasMessage("GitHub is not responding normally")
        .hasMessageNotContaining("token lacks scope")
        .hasMessageNotContaining("12345");
  }

  @Test
  void namesARejectedTokenInsteadOfCallingItAGenericOutage() {
    GitHubClient client = clientWith(GitHubTestData.TOKEN);
    server
        .expect(requestTo("https://api.github.com/graphql"))
        .andRespond(
            withStatus(HttpStatus.UNAUTHORIZED)
                .body("{\"message\":\"Bad credentials\"}")
                .contentType(MediaType.APPLICATION_JSON));

    // An expired or revoked token is a configuration problem. Reporting it as
    // GITHUB_UNAVAILABLE would send someone hunting a network fault.
    assertThatThrownBy(client::fetchContributionCalendar)
        .extracting(e -> ((GitHubUnavailableException) e).getCode())
        .isEqualTo("GITHUB_AUTH_FAILED");
  }
}
