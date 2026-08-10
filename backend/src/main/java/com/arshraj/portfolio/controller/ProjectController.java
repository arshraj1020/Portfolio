package com.arshraj.portfolio.controller;

import com.arshraj.portfolio.dto.ProjectDto;
import com.arshraj.portfolio.service.ProjectService;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/projects")
@Validated
public class ProjectController {

  /** Slugs only. Rejects path traversal and injection shapes before any lookup. */
  private static final String SLUG = "^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$";

  private final ProjectService service;

  public ProjectController(ProjectService service) {
    this.service = service;
  }

  @GetMapping
  public List<ProjectDto> list() {
    return service.findAll();
  }

  @GetMapping("/{projectId}")
  public ProjectDto byId(
      @PathVariable @Pattern(regexp = SLUG, message = "must be a lowercase slug") String projectId) {
    return service.findById(projectId);
  }
}
