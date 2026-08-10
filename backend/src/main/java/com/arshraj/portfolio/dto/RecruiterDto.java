package com.arshraj.portfolio.dto;

import java.util.List;

/**
 * The recruiter summary.
 *
 * Assembled server-side from the same sources the rest of the API uses — there
 * is no separate résumé document. Competency evidence is computed from the
 * project catalogue, so it cannot drift from the projects actually listed.
 */
public record RecruiterDto(
    String name,
    String headline,
    String location,
    String email,
    List<Link> links,
    List<Competency> competencies,
    List<ProjectDto> featuredProjects,
    List<EngineeringEntryDto> engineeringHighlights) {

  public record Link(String label, String href, boolean external) {}

  /** Evidence, not a rating: which real projects demonstrate this group. */
  public record Competency(String group, List<String> skills, List<String> evidence) {}
}
