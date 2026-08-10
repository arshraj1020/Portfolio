package com.arshraj.portfolio.github;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/github")
public class GitHubController {

  private final GitHubService service;

  public GitHubController(GitHubService service) {
    this.service = service;
  }

  @GetMapping
  public GitHubDto snapshot() {
    return service.snapshot();
  }
}
