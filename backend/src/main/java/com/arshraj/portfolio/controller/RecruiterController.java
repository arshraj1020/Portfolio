package com.arshraj.portfolio.controller;

import com.arshraj.portfolio.dto.RecruiterDto;
import com.arshraj.portfolio.service.RecruiterService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recruiter")
public class RecruiterController {

  private final RecruiterService service;

  public RecruiterController(RecruiterService service) {
    this.service = service;
  }

  @GetMapping
  public RecruiterDto profile() {
    return service.profile();
  }
}
