package com.arshraj.portfolio.service;

import com.arshraj.portfolio.content.EngineeringContent;
import com.arshraj.portfolio.dto.EngineeringEntryDto;
import com.arshraj.portfolio.exception.NotFoundException;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class EngineeringService {

  public List<EngineeringEntryDto> findAll() {
    return EngineeringContent.all();
  }

  public EngineeringEntryDto findById(String id) {
    return EngineeringContent.all().stream()
        .filter(e -> e.id().equals(id))
        .findFirst()
        .orElseThrow(
            () -> new NotFoundException("ENTRY_NOT_FOUND", "No engineering entry with id '" + id + "'"));
  }

  public List<String> categories() {
    return EngineeringContent.all().stream().map(EngineeringEntryDto::category).distinct().toList();
  }
}
