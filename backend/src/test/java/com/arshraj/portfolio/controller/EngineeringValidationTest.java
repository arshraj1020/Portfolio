package com.arshraj.portfolio.controller;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.arshraj.portfolio.config.PortfolioProperties;
import com.arshraj.portfolio.exception.NotFoundException;
import com.arshraj.portfolio.service.EngineeringService;
import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * The validation boundary.
 *
 * The service is mocked here specifically so the tests can assert that a
 * malformed identifier is rejected BEFORE any lookup happens. The sibling
 * {@link EngineeringControllerTest} exercises the real service and its content;
 * this class is only about where the request stops.
 *
 * Regression origin: {@code @Validated} routes method validation through an AOP
 * proxy that throws ConstraintViolationException, which had no handler and so
 * became a 500 instead of a 400.
 */
@WebMvcTest(EngineeringController.class)
@ActiveProfiles("test")
class EngineeringValidationTest {

  @Autowired private MockMvc mvc;

  @MockBean private EngineeringService service;

  @TestConfiguration
  static class Props {
    @Bean
    PortfolioProperties portfolioProperties() {
      return new PortfolioProperties(List.of("http://localhost:5173"));
    }
  }

  @Test
  void malformedIdIsRejectedWithFourHundred() throws Exception {
    mvc.perform(get("/api/engineering/NOT..A..SLUG"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.path").value("/api/engineering/NOT..A..SLUG"));
  }

  @Test
  void malformedIdNeverReachesTheService() throws Exception {
    mvc.perform(get("/api/engineering/NOT..A..SLUG")).andExpect(status().isBadRequest());
    mvc.perform(get("/api/engineering/UPPERCASE")).andExpect(status().isBadRequest());
    mvc.perform(get("/api/engineering/-leading-hyphen")).andExpect(status().isBadRequest());

    // The whole point of validating at the boundary: no lookup was attempted.
    verify(service, never()).findById(anyString());
  }

  /**
   * The rejected value must not leak through the VALIDATION fields.
   *
   * Note the scoping: `path` legitimately echoes the requested URI, which
   * necessarily contains the rejected value — that is ordinary error metadata,
   * present on every response in this envelope, and not a validation leak. An
   * earlier version of this test asserted over the whole response body and so
   * flagged its own `path` field. The assertions below therefore target the
   * fields that actually carry validation output.
   *
   * The regex is different: it is an implementation detail that should appear
   * NOWHERE in the response, so that one stays a whole-body check.
   */
  @Test
  void namesTheOffendingParameterWithoutLeakingTheRule() throws Exception {
    String rejected = "NOT..A..SLUG";

    mvc.perform(get("/api/engineering/" + rejected))
        .andExpect(status().isBadRequest())

        // The parameter is named, using our own annotation text.
        .andExpect(jsonPath("$.fieldErrors.entryId").exists())
        .andExpect(jsonPath("$.fieldErrors.entryId").value("must be a lowercase slug"))
        // Nothing beyond that one parameter is reported.
        .andExpect(jsonPath("$.fieldErrors.length()").value(1))
        // The method name is stripped from the property path ("byId.entryId").
        .andExpect(jsonPath("$.fieldErrors['byId.entryId']").doesNotExist())

        // The rejected value does not reach either validation-carrying field.
        .andExpect(jsonPath("$.message").value(Matchers.not(Matchers.containsString(rejected))))
        .andExpect(
            jsonPath("$.fieldErrors.entryId").value(Matchers.not(Matchers.containsString(rejected))))

        // The rule itself is never disclosed — not in the message, not anywhere.
        .andExpect(jsonPath("$.message").value(Matchers.not(Matchers.containsString("[a-z0-9]"))))
        .andExpect(
            jsonPath("$.fieldErrors.entryId")
                .value(Matchers.not(Matchers.containsString("[a-z0-9]"))))
        .andExpect(content().string(Matchers.not(Matchers.containsString("^[a-z0-9]"))))
        .andExpect(content().string(Matchers.not(Matchers.containsString("regexp"))))

        // The standard envelope is intact, path metadata included.
        .andExpect(jsonPath("$.error").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.path").value("/api/engineering/" + rejected))
        .andExpect(jsonPath("$.timestamp").exists());
  }

  @Test
  void wellFormedButUnknownIdIsAFourOhFourAndDoesReachTheService() throws Exception {
    when(service.findById("no-such-entry"))
        .thenThrow(new NotFoundException("ENTRY_NOT_FOUND", "No engineering entry with id 'no-such-entry'"));

    mvc.perform(get("/api/engineering/no-such-entry"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.error").value("ENTRY_NOT_FOUND"))
        .andExpect(jsonPath("$.status").value(404));

    // A valid slug is a legitimate question, so it is asked.
    verify(service, times(1)).findById("no-such-entry");
  }

  @Test
  void neitherFailureModeExposesInternals() throws Exception {
    when(service.findById("boom")).thenThrow(new IllegalStateException("jdbc:postgresql://secret@host/db"));

    mvc.perform(get("/api/engineering/NOT..A..SLUG"))
        .andExpect(jsonPath("$.trace").doesNotExist())
        .andExpect(jsonPath("$.exception").doesNotExist())
        .andExpect(jsonPath("$.stackTrace").doesNotExist());

    mvc.perform(get("/api/engineering/boom"))
        .andExpect(status().isInternalServerError())
        .andExpect(jsonPath("$.error").value("INTERNAL_ERROR"))
        .andExpect(jsonPath("$.message").value("Something went wrong"))
        .andExpect(content().string(Matchers.not(Matchers.containsString("jdbc:postgresql"))))
        .andExpect(content().string(Matchers.not(Matchers.containsString("IllegalStateException"))));
  }
}
