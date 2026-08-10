package com.arshraj.portfolio.config;

import static java.util.stream.Collectors.joining;
import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

/**
 * Guards the production configuration model itself.
 *
 * WHY IT IS A TEXT TEST
 *
 * The property worth asserting is "these settings have NO fallback", and a
 * fallback is invisible once Spring has resolved a value — by the time a
 * context exists, `${PORTFOLIO_DB_URL:jdbc:postgresql://localhost:5432/portfolio}`
 * and `${PORTFOLIO_DB_URL}` look identical if the variable happens to be set.
 * The absence of a default only exists in the file.
 *
 * Booting the prod profile to watch it fail was the alternative, and it is
 * worse: the run would also fail for want of a database, a free port and a
 * Docker daemon, so a green result would prove nothing in particular.
 */
class ProductionConfigTest {

  private static String read(String resource) throws IOException {
    return new String(
        new ClassPathResource(resource).getInputStream().readAllBytes(), StandardCharsets.UTF_8);
  }

  private static String prod() throws IOException {
    return read("application-prod.yml");
  }

  /**
   * Comment lines removed.
   *
   * The prod profile explains, in prose, why it must not fall back to
   * localhost — so a naive scan for that word would force the explanation to be
   * deleted to satisfy the test. Settings are what is under test here, not
   * documentation.
   */
  private static String settingsOnly(String yml) {
    return yml.lines().filter(line -> !line.strip().startsWith("#")).collect(joining("\n"));
  }

  @Test
  void theProductionProfileExists() throws IOException {
    assertThat(prod()).isNotBlank();
  }

  @Test
  void productionNeverFallsBackToADeveloperMachine() throws IOException {
    // The failure this prevents: the service starts, Flyway migrates nothing on
    // a database that does not exist, and the first request is a 500.
    String settings = settingsOnly(prod());
    assertThat(settings).doesNotContain("localhost");
    assertThat(settings).doesNotContain("127.0.0.1");
    assertThat(settings).doesNotContain("5432");
  }

  @Test
  void everyRequiredSettingIsMandatoryWithNoDefault() throws IOException {
    String yml = prod();
    for (String required :
        new String[] {
          "PORTFOLIO_DB_URL",
          "PORTFOLIO_DB_USER",
          "PORTFOLIO_DB_PASSWORD",
          "PORTFOLIO_FRONTEND_URL",
          "GITHUB_USERNAME"
        }) {
      assertThat(yml)
          .as("%s must be referenced in the prod profile", required)
          .contains("${" + required + "}");
      assertThat(yml)
          .as("%s must have NO default, so a missing value stops startup", required)
          .doesNotContain("${" + required + ":");
    }
  }

  @Test
  void theGitHubTokenStaysOptionalInProduction() throws IOException {
    // Every GitHub endpoint used is public and the snapshot is cached for 15
    // minutes, so a deployment with no credential at all is a supported — and
    // arguably the correct — production configuration.
    assertThat(prod()).contains("${GITHUB_TOKEN:}");
  }

  @Test
  void noConfigurationFileContainsALiteralCredential() throws IOException {
    for (String file : new String[] {"application.yml", "application-prod.yml"}) {
      String yml = settingsOnly(read(file));
      assertThat(yml).as(file).doesNotContainPattern("ghp_[A-Za-z0-9]");
      assertThat(yml).as(file).doesNotContainPattern("github_pat_[A-Za-z0-9]");
      // A password line must be a placeholder, never a value.
      assertThat(yml)
          .as("%s must not hardcode a password", file)
          .doesNotContainPattern("password:\\s*[^$\\s#][^\\n]*");
    }
  }

  @Test
  void bothProfilesRefuseToLeakInternalsInAnErrorResponse() throws IOException {
    for (String file : new String[] {"application.yml", "application-prod.yml"}) {
      assertThat(read(file)).as(file).contains("include-stacktrace: never");
      assertThat(read(file)).as(file).contains("include-message: never");
    }
  }

  @Test
  void theServerBindsThePortTheHostingPlatformChose() throws IOException {
    // Managed platforms inject PORT and health-check the port they picked.
    // Binding 8080 regardless is the most common way a Java service deploys
    // "successfully" and is then marked unhealthy.
    assertThat(read("application.yml")).contains("${PORT:");
  }

  @Test
  void productionNeverLetsHibernateTouchTheSchema() throws IOException {
    assertThat(prod()).contains("ddl-auto: validate");
    assertThat(prod()).doesNotContain("ddl-auto: update");
    assertThat(prod()).doesNotContain("ddl-auto: create");
  }
}
