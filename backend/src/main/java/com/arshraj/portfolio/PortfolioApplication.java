package com.arshraj.portfolio;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * Portfolio backend.
 *
 * A modular monolith on purpose. The surface here is a handful of read-only
 * endpoints plus, later, cached third-party data, a contact inbox and an AI
 * assistant — a scale at which splitting into services would add deployment
 * and failure modes without removing any coupling.
 */
@SpringBootApplication
@ConfigurationPropertiesScan
public class PortfolioApplication {
  public static void main(String[] args) {
    SpringApplication.run(PortfolioApplication.class, args);
  }
}
