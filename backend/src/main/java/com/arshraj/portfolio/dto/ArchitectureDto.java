package com.arshraj.portfolio.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/**
 * Architecture document.
 *
 * Deliberately the SAME shape as the frontend's existing architecture model
 * rather than a second, normalised schema. This is a document, not a set of
 * relations, and the UI already renders exactly this structure.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ArchitectureDto(
    String projectId,
    String title,
    String status,
    String summary,
    String source,
    String sourceUrl,
    List<Node> nodes,
    List<Edge> edges,
    List<View> views) {

  @JsonInclude(JsonInclude.Include.NON_NULL)
  public record Node(
      String id,
      String label,
      String kind,
      String status,
      List<String> technology,
      String responsibility,
      String module,
      String detail) {}

  @JsonInclude(JsonInclude.Include.NON_NULL)
  public record Edge(String id, String from, String to, String label, String status) {}

  @JsonInclude(JsonInclude.Include.NON_NULL)
  public record View(
      String id, String name, String summary, List<List<String>> layers, Aside aside) {}

  public record Aside(String from, List<String> nodeIds) {}
}
