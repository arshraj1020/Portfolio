package com.arshraj.portfolio.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.arshraj.portfolio.support.PostgresIntegrationTest;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;

/**
 * Proves the integration suite runs against a throwaway container, and that
 * Flyway actually built the schema in it.
 *
 * Every assertion here exists because of a real failure:
 *
 *  1. The test profile disabled Flyway AND ddl-auto: validate, so nothing was
 *     created and nothing noticed. Two silent switches cancelled into a green
 *     startup and a 500 at query time.
 *  2. A Docker-availability guard did `return;` inside @DynamicPropertySource
 *     when Testcontainers could not reach Docker. That registered no properties,
 *     so the suite fell back to the developer database in application.yml,
 *     migrated it, and passed — against the wrong database entirely.
 *
 * The second one is why this class asserts on the connection itself and not
 * only on the schema. A suite that cannot tell which database it is talking to
 * cannot be trusted when it is green.
 */
@PostgresIntegrationTest
class SchemaMigrationIT {

  @Autowired private JdbcTemplate jdbc;
  @Autowired private DataSource dataSource;
  @Autowired private PostgreSQLContainer<?> postgres;

  @Test
  void connectsToTheContainerAndNotTheDeveloperDatabase() throws SQLException {
    String url;
    try (Connection connection = dataSource.getConnection()) {
      url = connection.getMetaData().getURL();
    }

    int mappedPort = postgres.getMappedPort(PostgreSQLContainer.POSTGRESQL_PORT);

    // The container publishes on an ephemeral host port. Asserting on that port
    // is what makes "accidentally passing against localhost:5432/portfolio"
    // impossible rather than merely unlikely.
    assertThat(url).contains(":" + mappedPort + "/portfolio_test");
    assertThat(url).doesNotContain(":5432/portfolio");
    assertThat(mappedPort).isNotEqualTo(PostgreSQLContainer.POSTGRESQL_PORT);
    assertThat(postgres.isRunning()).isTrue();
  }

  @Test
  void reportsTheContainerDatabaseUserAndSchema() {
    Map<String, Object> where =
        jdbc.queryForMap(
            "SELECT current_database() AS db, current_schema() AS schema, current_user AS usr");

    assertThat(where.get("db")).isEqualTo("portfolio_test");
    assertThat(where.get("schema")).isEqualTo("public");
    assertThat(where.get("usr")).isEqualTo("portfolio");
  }

  @Test
  void flywayRanInsideTheContainerAndRecordedEveryMigrationAsSuccessful() {
    List<Map<String, Object>> history =
        jdbc.queryForList(
            "SELECT version, description, success FROM flyway_schema_history"
                + " WHERE version IS NOT NULL ORDER BY installed_rank");

    assertThat(history).hasSize(2);
    assertThat(history.get(0)).containsEntry("version", "1").containsEntry("success", true);
    assertThat(history.get(1)).containsEntry("version", "2").containsEntry("success", true);
  }

  @Test
  void createdAllThreeTablesInThePublicSchema() {
    List<String> tables =
        jdbc.queryForList(
            "SELECT table_name FROM information_schema.tables"
                + " WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
                + " ORDER BY table_name",
            String.class);

    assertThat(tables)
        .contains("project", "project_highlight", "project_stack", "flyway_schema_history");
  }

  @Test
  void appliedTheConstraintsThatMakeInvalidRowsImpossible() {
    List<String> constraints =
        jdbc.queryForList(
            "SELECT conname FROM pg_constraint c"
                + " JOIN pg_class t ON t.oid = c.conrelid"
                + " WHERE t.relname = 'project'",
            String.class);
    assertThat(constraints).contains("project_domain_valid", "project_form_valid");

    List<String> indexes =
        jdbc.queryForList(
            "SELECT indexname FROM pg_indexes WHERE tablename = 'project'", String.class);
    assertThat(indexes).contains("project_display_order_key");
  }

  @Test
  void seededTheCatalogueWithItsOrderedCollections() {
    assertThat(jdbc.queryForObject("SELECT count(*) FROM project", Integer.class)).isEqualTo(5);

    assertThat(jdbc.queryForList("SELECT id FROM project ORDER BY display_order", String.class))
        .containsExactly(
            "vakilconnect",
            "traffic-incident-analysis",
            "robot-imitation-learning",
            "multiple-disease-prediction",
            "workshop-booking");

    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM project_stack WHERE project_id = 'vakilconnect'",
                Integer.class))
        .isEqualTo(8);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM project_highlight WHERE project_id = 'vakilconnect'",
                Integer.class))
        .isEqualTo(4);

    // Position columns must survive the round trip, or @OrderColumn is a lie.
    assertThat(
            jdbc.queryForObject(
                "SELECT technology FROM project_stack"
                    + " WHERE project_id = 'vakilconnect' AND position = 0",
                String.class))
        .isEqualTo("Java 21");
  }

  @Test
  void hibernateValidatedAgainstThisSchemaAtStartup() {
    // Reaching this point at all means ddl-auto: validate accepted the migrated
    // schema — the EntityManagerFactory is built during context refresh, so a
    // mismatch would have failed before any test method ran.
    assertThat(jdbc.queryForObject("SELECT 1", Integer.class)).isEqualTo(1);
  }
}
