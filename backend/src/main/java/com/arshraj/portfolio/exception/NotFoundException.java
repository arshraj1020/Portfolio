package com.arshraj.portfolio.exception;

/** A resource was addressed correctly but does not exist. Maps to 404. */
public class NotFoundException extends RuntimeException {

  private final String code;

  public NotFoundException(String code, String message) {
    super(message);
    this.code = code;
  }

  public String getCode() {
    return code;
  }
}
