package com.arshraj.portfolio.repository;

import com.arshraj.portfolio.entity.ProjectEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProjectRepository extends JpaRepository<ProjectEntity, String> {

  /** Curated order — strongest work first. */
  List<ProjectEntity> findAllByOrderByDisplayOrderAsc();
}
