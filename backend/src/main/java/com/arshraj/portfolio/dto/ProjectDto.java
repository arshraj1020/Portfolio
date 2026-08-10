package com.arshraj.portfolio.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/**
 * Wire shape for a project.
 *
 * Field names mirror {@code Project} in the frontend's {@code src/api/types.ts}
 * so the UI model does not have to change when it switches from the local
 * source to this API. Optional fields are omitted rather than sent as null,
 * which matches the TypeScript optional-property contract.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ProjectDto(
    String id,
    String title,
    String kind,
    String period,
    String domain,
    List<String> stack,
    String problem,
    String solution,
    List<String> highlights,
    String github,
    String live,
    String form,
    String playground,
    String architecture) {}
