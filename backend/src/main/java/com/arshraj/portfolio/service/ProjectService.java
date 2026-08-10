package com.arshraj.portfolio.service;

import com.arshraj.portfolio.dto.ProjectDto;
import com.arshraj.portfolio.entity.ProjectEntity;
import com.arshraj.portfolio.exception.NotFoundException;
import com.arshraj.portfolio.repository.ProjectRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads the persisted project catalogue and maps it onto the wire contract. */
@Service
@Transactional(readOnly = true)
public class ProjectService {

  private final ProjectRepository repository;

  public ProjectService(ProjectRepository repository) {
    this.repository = repository;
  }

  public List<ProjectDto> findAll() {
    return repository.findAllByOrderByDisplayOrderAsc().stream().map(ProjectService::toDto).toList();
  }

  public ProjectDto findById(String id) {
    return repository
        .findById(id)
        .map(ProjectService::toDto)
        .orElseThrow(
            () -> new NotFoundException("PROJECT_NOT_FOUND", "No project with id '" + id + "'"));
  }

  /** Entities never leave this layer. */
  static ProjectDto toDto(ProjectEntity e) {
    return new ProjectDto(
        e.getId(),
        e.getTitle(),
        e.getKind(),
        e.getPeriod(),
        e.getDomain(),
        List.copyOf(e.getStack()),
        e.getProblem(),
        e.getSolution(),
        List.copyOf(e.getHighlights()),
        e.getGithubUrl(),
        e.getLiveUrl(),
        e.getForm(),
        e.getPlaygroundId(),
        e.getArchitectureId());
  }
}
