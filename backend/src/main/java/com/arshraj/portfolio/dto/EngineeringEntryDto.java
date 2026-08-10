package com.arshraj.portfolio.dto;

/** Mirrors {@code EngineeringEntry} in the frontend contract, field for field. */
public record EngineeringEntryDto(
    String id,
    String title,
    String category,
    String date,
    String summary,
    String problem,
    String context,
    String investigation,
    String decision,
    String tradeoffs,
    String result) {}
