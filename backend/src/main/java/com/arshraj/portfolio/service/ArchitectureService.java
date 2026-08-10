package com.arshraj.portfolio.service;

import com.arshraj.portfolio.content.ArchitectureContent;
import com.arshraj.portfolio.dto.ArchitectureDto;
import com.arshraj.portfolio.exception.NotFoundException;
import org.springframework.stereotype.Service;

@Service
public class ArchitectureService {

  public ArchitectureDto findByProjectId(String projectId) {
    return ArchitectureContent.byProjectId(projectId)
        .orElseThrow(
            () ->
                new NotFoundException(
                    "ARCHITECTURE_NOT_FOUND", "No architecture documented for '" + projectId + "'"));
  }
}
