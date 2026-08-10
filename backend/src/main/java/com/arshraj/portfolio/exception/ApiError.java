package com.arshraj.portfolio.exception;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.Map;

/**
 * One error shape for the whole API, so a client parses every failure the same
 * way. {@code code} is a stable machine-readable token; {@code message} is for
 * humans and never contains an exception message or a stack trace.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiError(
    String error, String message, int status, String path, Instant timestamp,
    Map<String, String> fieldErrors) {

  public static ApiError of(String code, String message, int status, String path) {
    return new ApiError(code, message, status, path, Instant.now(), null);
  }

  public static ApiError withFields(
      String code, String message, int status, String path, Map<String, String> fieldErrors) {
    return new ApiError(code, message, status, path, Instant.now(), fieldErrors);
  }
}
