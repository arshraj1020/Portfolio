package com.arshraj.portfolio.service;

import com.arshraj.portfolio.content.ProfileContent;
import com.arshraj.portfolio.dto.EngineeringEntryDto;
import com.arshraj.portfolio.dto.ProjectDto;
import com.arshraj.portfolio.dto.RecruiterDto;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * Assembles the recruiter summary from the other services.
 *
 * Nothing here is a second copy of the résumé. Competency evidence is derived
 * by matching the skill taxonomy against the live project catalogue, so a
 * group cannot advertise a project that is no longer published, and a group
 * with no supporting project is omitted rather than shown as an empty claim.
 */
@Service
public class RecruiterService {

  private static final int FEATURED_PROJECTS = 3;
  private static final int HIGHLIGHTS = 3;

  private final ProjectService projectService;
  private final EngineeringService engineeringService;

  public RecruiterService(ProjectService projectService, EngineeringService engineeringService) {
    this.projectService = projectService;
    this.engineeringService = engineeringService;
  }

  public RecruiterDto profile() {
    List<ProjectDto> projects = projectService.findAll();

    return new RecruiterDto(
        ProfileContent.NAME,
        ProfileContent.HEADLINE,
        ProfileContent.LOCATION,
        ProfileContent.EMAIL,
        ProfileContent.links(),
        competencies(projects),
        projects.stream().limit(FEATURED_PROJECTS).toList(),
        highlights());
  }

  private List<RecruiterDto.Competency> competencies(List<ProjectDto> projects) {
    List<RecruiterDto.Competency> result = new ArrayList<>();

    for (String group : ProfileContent.GROUP_ORDER) {
      List<String> skills = ProfileContent.SKILL_GROUPS.getOrDefault(group, List.of());
      List<String> evidence =
          projects.stream()
              .filter(p -> p.stack().stream().anyMatch(tech -> mentionsAny(tech, skills)))
              .map(ProjectDto::title)
              .toList();

      if (!skills.isEmpty() && !evidence.isEmpty()) {
        result.add(new RecruiterDto.Competency(group, skills, evidence));
      }
    }
    return result;
  }

  /**
   * Stack entries carry versions ("Spring Boot 3.5") while the taxonomy does
   * not, and sometimes the taxonomy is the more specific of the two
   * ("JWT Auth" against "JWT"). Compare in both directions.
   */
  private static boolean mentionsAny(String stackEntry, List<String> skills) {
    String tech = stackEntry.toLowerCase();
    return skills.stream()
        .anyMatch(
            skill -> {
              String s = skill.toLowerCase();
              return tech.contains(s) || s.contains(tech);
            });
  }

  /** One entry per category before repeating, so the sample shows range. */
  private List<EngineeringEntryDto> highlights() {
    Set<String> seenCategories = new LinkedHashSet<>();
    List<EngineeringEntryDto> picked = new ArrayList<>();

    for (EngineeringEntryDto entry : engineeringService.findAll()) {
      if (picked.size() == HIGHLIGHTS) break;
      if (seenCategories.add(entry.category())) picked.add(entry);
    }
    for (EngineeringEntryDto entry : engineeringService.findAll()) {
      if (picked.size() == HIGHLIGHTS) break;
      if (!picked.contains(entry)) picked.add(entry);
    }
    return picked;
  }
}
