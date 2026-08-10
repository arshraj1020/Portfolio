package com.arshraj.portfolio.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * The database every integration test runs against.
 *
 * `@ServiceConnection` binds this container's real JDBC URL, username and
 * password to spring.datasource.* . Spring Boot starts and stops the container
 * around the application context, so there is no lifecycle code here and no
 * property plumbing to get wrong.
 *
 * This replaces a hand-rolled @DynamicPropertySource whose Docker-availability
 * guard did `return;` when Testcontainers could not reach Docker. That
 * registered no properties at all, so the context quietly fell back to the
 * developer database in application.yml — and the suite went green while
 * testing the wrong thing.
 *
 * There is deliberately NO fallback now. If Docker is unreachable this bean
 * fails to create, the context fails to start, and every integration test
 * errors with the Testcontainers message. A missing container must be a
 * failure, not a downgrade.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

  /** Matches the production major version; the schema is PostgreSQL-specific. */
  private static final DockerImageName IMAGE = DockerImageName.parse("postgres:16-alpine");

  @Bean
  @ServiceConnection
  PostgreSQLContainer<?> postgresContainer() {
    return new PostgreSQLContainer<>(IMAGE)
        .withDatabaseName("portfolio_test")
        .withUsername("portfolio")
        .withPassword("portfolio");
  }
}
