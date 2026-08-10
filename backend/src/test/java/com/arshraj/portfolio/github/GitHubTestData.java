package com.arshraj.portfolio.github;

import java.time.Duration;

/** Fixtures shared by the GitHub tests. Bodies are trimmed GitHub REST payloads. */
final class GitHubTestData {

  static final String TOKEN = "ghp_ThisIsAFakeTokenForTestsOnly000000000";

  private GitHubTestData() {}

  static GitHubProperties properties(String token) {
    return new GitHubProperties(
        "arshraj1020",
        token,
        "https://api.github.com",
        Duration.ofMinutes(15),
        Duration.ofSeconds(3),
        Duration.ofSeconds(5),
        12);
  }

  static final String USER_JSON =
      """
      {
        "login": "arshraj1020",
        "id": 1,
        "html_url": "https://github.com/arshraj1020",
        "public_repos": 15,
        "followers": 2,
        "following": 3
      }
      """;

  static final String REPOS_JSON =
      """
      [
        {
          "name": "vakil-connect",
          "description": "Legal consultation platform",
          "html_url": "https://github.com/arshraj1020/vakil-connect",
          "language": "Java",
          "stargazers_count": 3,
          "forks_count": 1,
          "updated_at": "2026-07-01T10:00:00Z",
          "private": false,
          "fork": false,
          "archived": false
        },
        {
          "name": "road-incident-detection-system",
          "description": null,
          "html_url": "https://github.com/arshraj1020/road-incident-detection-system",
          "language": "Python",
          "stargazers_count": 0,
          "forks_count": 0,
          "updated_at": "2026-06-01T10:00:00Z",
          "private": false,
          "fork": false,
          "archived": false
        },
        {
          "name": "multiple-disease-prediction",
          "description": "   ",
          "html_url": "https://github.com/arshraj1020/multiple-disease-prediction",
          "language": "Python",
          "stargazers_count": 1,
          "forks_count": 0,
          "updated_at": "2026-05-01T10:00:00Z",
          "private": false,
          "fork": false,
          "archived": false
        },
        {
          "name": "a-fork-of-someone-elses-work",
          "description": "Not mine",
          "html_url": "https://github.com/arshraj1020/a-fork-of-someone-elses-work",
          "language": "Go",
          "stargazers_count": 900,
          "forks_count": 40,
          "updated_at": "2026-08-01T10:00:00Z",
          "private": false,
          "fork": true,
          "archived": false
        },
        {
          "name": "secret-work",
          "description": "Should never be published",
          "html_url": "https://github.com/arshraj1020/secret-work",
          "language": "Rust",
          "stargazers_count": 0,
          "forks_count": 0,
          "updated_at": "2026-08-05T10:00:00Z",
          "private": true,
          "fork": false,
          "archived": false
        },
        {
          "name": "no-language-here",
          "description": "Docs only",
          "html_url": "https://github.com/arshraj1020/no-language-here",
          "language": null,
          "stargazers_count": 0,
          "forks_count": 0,
          "updated_at": "2026-04-01T10:00:00Z",
          "private": false,
          "fork": false,
          "archived": false
        }
      ]
      """;
}
