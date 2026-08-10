package com.arshraj.portfolio.exception;

import com.arshraj.portfolio.github.GitHubUnavailableException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Turns exceptions into the single {@link ApiError} envelope.
 *
 * Nothing derived from an exception message reaches the client on a 500 — an
 * unexpected failure is logged in full server-side and answered with a fixed
 * string, because exception text routinely contains SQL, paths and parameters.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

  private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

  @ExceptionHandler(NotFoundException.class)
  public ResponseEntity<ApiError> handleNotFound(NotFoundException ex, HttpServletRequest req) {
    return ResponseEntity.status(HttpStatus.NOT_FOUND)
        .body(ApiError.of(ex.getCode(), ex.getMessage(), 404, req.getRequestURI()));
  }

  /** Unmapped URL under the API. Answered in the same envelope, not Spring's default page. */
  @ExceptionHandler(NoResourceFoundException.class)
  public ResponseEntity<ApiError> handleNoResource(
      NoResourceFoundException ex, HttpServletRequest req) {
    return ResponseEntity.status(HttpStatus.NOT_FOUND)
        .body(ApiError.of("NOT_FOUND", "No such endpoint", 404, req.getRequestURI()));
  }

  /**
   * Constraint violations on path variables and request parameters.
   *
   * Spring has TWO method-validation paths and they throw different exceptions:
   *
   *   - A controller annotated {@code @Validated} is proxied by
   *     MethodValidationPostProcessor, and a violation throws
   *     {@link ConstraintViolationException} — which carries no HTTP semantics,
   *     so without this handler it falls through to the catch-all and becomes
   *     a 500.
   *   - A controller WITHOUT {@code @Validated} uses the built-in method
   *     validation added in Spring Framework 6.1, which throws
   *     {@link HandlerMethodValidationException} instead.
   *
   * Our controllers use the first path. The second is handled below as well, so
   * that removing or adding {@code @Validated} on a controller can never
   * silently change a 400 into a 500.
   */
  @ExceptionHandler(ConstraintViolationException.class)
  public ResponseEntity<ApiError> handleConstraintViolation(
      ConstraintViolationException ex, HttpServletRequest req) {
    Map<String, String> fields = new LinkedHashMap<>();
    for (ConstraintViolation<?> violation : ex.getConstraintViolations()) {
      // Property paths look like "byId.entryId"; only the parameter name is
      // useful to a client, and the method name is an implementation detail.
      String path = String.valueOf(violation.getPropertyPath());
      String parameter = path.substring(path.lastIndexOf('.') + 1);
      // The message is our own annotation text, never the offending value and
      // never the regex itself.
      fields.putIfAbsent(parameter, violation.getMessage());
    }
    return ResponseEntity.badRequest()
        .body(ApiError.withFields("VALIDATION_FAILED", "Request parameters are invalid", 400,
            req.getRequestURI(), fields.isEmpty() ? null : fields));
  }

  @ExceptionHandler(HandlerMethodValidationException.class)
  public ResponseEntity<ApiError> handleParamValidation(
      HandlerMethodValidationException ex, HttpServletRequest req) {
    return ResponseEntity.badRequest()
        .body(ApiError.of("VALIDATION_FAILED", "Request parameters are invalid", 400,
            req.getRequestURI()));
  }

  /** Body validation. Field-level detail is safe to return: it is our own schema. */
  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<ApiError> handleBodyValidation(
      MethodArgumentNotValidException ex, HttpServletRequest req) {
    Map<String, String> fields = new LinkedHashMap<>();
    ex.getBindingResult()
        .getFieldErrors()
        .forEach(e -> fields.putIfAbsent(e.getField(), e.getDefaultMessage()));
    return ResponseEntity.badRequest()
        .body(ApiError.withFields("VALIDATION_FAILED", "Request body is invalid", 400,
            req.getRequestURI(), fields));
  }

  /**
   * GitHub is a third party, so its failures are not our failures.
   *
   * A 503 says "this section is temporarily unavailable" rather than "the
   * portfolio is broken", and lets the frontend show a scoped error instead of
   * an error page. GitHub's own response body is never forwarded — the code and
   * message here are our vocabulary, chosen when the call was made.
   */
  @ExceptionHandler(GitHubUnavailableException.class)
  public ResponseEntity<ApiError> handleGitHub(
      GitHubUnavailableException ex, HttpServletRequest req) {
    // Logged without the cause chain's body; the client gets neither.
    log.warn("GitHub integration failed: {}", ex.getCode());

    HttpStatus status =
        "GITHUB_USER_NOT_FOUND".equals(ex.getCode())
            ? HttpStatus.NOT_FOUND
            : HttpStatus.SERVICE_UNAVAILABLE;

    return ResponseEntity.status(status)
        .body(ApiError.of(ex.getCode(), ex.getMessage(), status.value(), req.getRequestURI()));
  }

  @ExceptionHandler(Exception.class)
  public ResponseEntity<ApiError> handleUnexpected(Exception ex, HttpServletRequest req) {
    log.error("Unhandled exception for {} {}", req.getMethod(), req.getRequestURI(), ex);
    return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
        .body(ApiError.of("INTERNAL_ERROR", "Something went wrong", 500, req.getRequestURI()));
  }
}
