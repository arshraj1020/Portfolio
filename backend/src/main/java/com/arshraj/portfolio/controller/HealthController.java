package com.arshraj.portfolio.controller;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Liveness probe.
 *
 * Deliberately returns nothing but a status. Spring Boot Actuator was not
 * added: its health endpoint reports component detail (database reachability,
 * disk space, driver versions) that is useful internally and unnecessary
 * exposure on a public URL, and the dependency would earn its place only once
 * there is something real to monitor.
 */
@RestController
@RequestMapping("/api/health")
public class HealthController {

  @GetMapping
  public Map<String, String> health() {
    return Map.of("status", "UP");
  }
}
