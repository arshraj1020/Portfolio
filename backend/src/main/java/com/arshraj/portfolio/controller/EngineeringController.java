package com.arshraj.portfolio.controller;

import com.arshraj.portfolio.dto.EngineeringEntryDto;
import com.arshraj.portfolio.service.EngineeringService;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/engineering")
@Validated
public class EngineeringController {

  private static final String SLUG = "^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$";

  private final EngineeringService service;

  public EngineeringController(EngineeringService service) {
    this.service = service;
  }

  @GetMapping
  public List<EngineeringEntryDto> list(@RequestParam(required = false) String category) {
    if (category == null || category.isBlank()) {
      return service.findAll();
    }
    return service.findAll().stream().filter(e -> e.category().equalsIgnoreCase(category)).toList();
  }

  @GetMapping("/{entryId}")
  public EngineeringEntryDto byId(
      @PathVariable @Pattern(regexp = SLUG, message = "must be a lowercase slug") String entryId) {
    return service.findById(entryId);
  }
}
