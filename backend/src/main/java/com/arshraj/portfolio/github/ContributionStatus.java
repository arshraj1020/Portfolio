package com.arshraj.portfolio.github;

/**
 * Why the contribution calendar is, or is not, in the response.
 *
 * WHY THIS EXISTS
 *
 * `contributions: null` answers "is there a calendar?" and nothing else. Five
 * genuinely different situations collapsed into that one null, and the UI had
 * to guess between them — which is how the section came to tell a reader with a
 * perfectly good token that a token was needed.
 *
 * Now the cause travels with the answer. The browser gets our own vocabulary,
 * never GitHub's message, and can say something true in each case.
 */
public enum ContributionStatus {

  /** Calendar present. */
  OK,

  /** No token configured. GraphQL is authenticated-only, so nothing was sent. */
  NO_TOKEN,

  /** A token IS configured and GitHub rejected it — expired, revoked, mistyped. */
  AUTH_FAILED,

  /** GitHub's GraphQL rate limit is exhausted. Transient. */
  RATE_LIMITED,

  /** Unreachable, timed out, or answered with something unusable. Transient. */
  UNAVAILABLE
}
