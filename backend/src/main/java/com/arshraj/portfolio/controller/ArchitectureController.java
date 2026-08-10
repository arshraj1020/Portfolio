package com.arshraj.portfolio.controller;

import com.arshraj.portfolio.dto.ArchitectureDto;
import com.arshraj.portfolio.service.ArchitectureService;
import jakarta.validation.constraints.Pattern;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/architecture")
@Validated
public class ArchitectureController {

  private static final String SLUG = "^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$";

  private final ArchitectureService service;

  public ArchitectureController(ArchitectureService service) {
    this.service = service;
  }

  @GetMapping("/{projectId}")
  public ArchitectureDto byProjectId(
      @PathVariable @Pattern(regexp = SLUG, message = "must be a lowercase slug") String projectId) {
    return service.findByProjectId(projectId);
  }
}
