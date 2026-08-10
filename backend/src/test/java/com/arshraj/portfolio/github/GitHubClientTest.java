package com.arshraj.portfolio.github;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.headerDoesNotExist;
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
}
