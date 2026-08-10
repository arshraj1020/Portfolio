package com.arshraj.portfolio.github;

/**
 * GitHub could not be reached, refused us, or sent something unusable.
 *
 * Carries only our own code and message. The cause is logged server-side; the
 * client never sees GitHub's response body, headers or status text.
 */
public class GitHubUnavailableException extends RuntimeException {

  private final String code;

  public GitHubUnavailableException(String code, String message, Throwable cause) {
    super(message, cause);
    this.code = code;
  }

  public GitHubUnavailableException(String code, String message) {
    this(code, message, null);
  }

  public String getCode() {
    return code;
  }
}
