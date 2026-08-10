package com.arshraj.portfolio.config;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * A Clock bean so time-dependent behaviour — currently the GitHub cache TTL —
 * can be driven deterministically in tests instead of with Thread.sleep.
 */
@Configuration
public class ClockConfig {

  @Bean
  public Clock clock() {
    return Clock.systemUTC();
  }
}
