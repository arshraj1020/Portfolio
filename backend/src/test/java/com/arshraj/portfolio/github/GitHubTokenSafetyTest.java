package com.arshraj.portfolio.github;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * The token is a credential, so it gets its own test class.
 *
 * Logs are the leak nobody notices: they are shipped to third-party
 * aggregators, pasted into issues and screenshotted in interviews. A token that
 * never appears in a log line cannot leak through any of those.
 */
class GitHubTokenSafetyTest {

  private ListAppender<ILoggingEvent> appender;
  private Logger portfolioLogger;
  private Level originalLevel;

  @BeforeEach
  void captureLogs() {
    portfolioLogger = (Logger) LoggerFactory.getLogger("com.arshraj.portfolio");
    originalLevel = portfolioLogger.getLevel();
    // TRACE, so the test sees strictly more than production would ever emit.
    portfolioLogger.setLevel(Level.TRACE);
    appender = new ListAppender<>();
    appender.start();
    portfolioLogger.addAppender(appender);
  }

  @AfterEach
  void releaseLogs() {
    portfolioLogger.detachAppender(appender);
    portfolioLogger.setLevel(originalLevel);
  }

  private String capturedLogs() {
    return appender.list.stream()
        .map(
            e -> {
              StringWriter text = new StringWriter();
              text.append(e.getFormattedMessage());
              if (e.getThrowableProxy() != null) {
                // Include the whole cause chain: a token smuggled into an
                // exception message would surface here.
                text.append(' ').append(e.getThrowableProxy().getMessage());
              }
              return text.toString();
            })
        .collect(Collectors.joining("\n"));
  }

  @Test
  void configuringTheClientLogsThatATokenExistsButNeverItsValue() {
    GitHubProperties properties = GitHubTestData.properties(GitHubTestData.TOKEN);

    new GitHubClientConfig().gitHubRestClient(properties);

    String logs = capturedLogs();
    assertThat(logs).contains("with an access token");
    assertThat(logs).doesNotContain(GitHubTestData.TOKEN);
    assertThat(logs).doesNotContain("ghp_");
    assertThat(logs).doesNotContain("Bearer");
  }

  @Test
  void aFailedRequestNeverLogsTheAuthorizationHeader() {
    GitHubProperties properties = GitHubTestData.properties(GitHubTestData.TOKEN);
    RestClient.Builder builder = RestClient.builder();
    MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    GitHubClient client =
        new GitHubClient(GitHubClientConfig.applyDefaults(builder, properties).build(), properties);

    server
        .expect(org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo(
            "https://api.github.com/users/arshraj1020"))
        .andRespond(
            withStatus(HttpStatus.UNAUTHORIZED)
                .body("{\"message\":\"Bad credentials\"}")
                .contentType(MediaType.APPLICATION_JSON));

    assertThatThrownBy(client::fetchUser).isInstanceOf(GitHubUnavailableException.class);

    String logs = capturedLogs();
    assertThat(logs).doesNotContain(GitHubTestData.TOKEN);
    assertThat(logs).doesNotContain("ghp_");
    assertThat(logs).doesNotContain("Bearer");
  }

  @Test
  void theExceptionThatReachesTheHandlerCarriesNoTokenInAnyFrame() {
    GitHubProperties properties = GitHubTestData.properties(GitHubTestData.TOKEN);
    RestClient.Builder builder = RestClient.builder();
    MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    GitHubClient client =
        new GitHubClient(GitHubClientConfig.applyDefaults(builder, properties).build(), properties);

    server
        .expect(org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo(
            "https://api.github.com/users/arshraj1020"))
        .andRespond(withStatus(HttpStatus.UNAUTHORIZED).body("{}").contentType(MediaType.APPLICATION_JSON));

    GitHubUnavailableException thrown =
        org.assertj.core.api.Assertions.catchThrowableOfType(
            client::fetchUser, GitHubUnavailableException.class);

    StringWriter trace = new StringWriter();
    thrown.printStackTrace(new PrintWriter(trace));

    // Even if a later change starts logging the full exception, the token must
    // not be reachable through it.
    assertThat(trace.toString()).doesNotContain(GitHubTestData.TOKEN);
  }

  @Test
  void anAbsentTokenIsASupportedConfigurationRatherThanAStartupFailure() {
    GitHubProperties properties = GitHubTestData.properties(null);

    // Every endpoint used is public, so a deployment with no secret configured
    // must work — otherwise the fallback is "invent the data", which is worse.
    assertThat(properties.hasToken()).isFalse();
    assertThat(new GitHubClientConfig().gitHubRestClient(properties)).isNotNull();
    assertThat(capturedLogs()).contains("without a token");
  }
}
