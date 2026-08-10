package com.arshraj.portfolio.content;

import com.arshraj.portfolio.dto.RecruiterDto;
import java.util.List;
import java.util.Map;

/**
 * Identity and the skill taxonomy.
 *
 * Small, stable, and read on every recruiter request — a table would add a
 * join and a migration for a record that changes perhaps twice a year.
 */
public final class ProfileContent {

  private ProfileContent() {}

  public static final String NAME = "Arsh Raj";
  public static final String HEADLINE = "Backend / AI Engineer";
  public static final String LOCATION = "Ranchi, India";
  public static final String EMAIL = "officialarshraj@gmail.com";

  /** Only links that actually exist. No résumé entry: no résumé asset is published. */
  public static List<RecruiterDto.Link> links() {
    return List.of(
        new RecruiterDto.Link("GitHub", "https://github.com/arshraj1020", true),
        new RecruiterDto.Link("LinkedIn", "https://linkedin.com/in/arsh-raj-a763322a4", true),
        new RecruiterDto.Link("LeetCode", "https://leetcode.com/u/arshraj1020/", true),
        new RecruiterDto.Link("Email", "mailto:" + EMAIL, false));
  }

  /**
   * Skill groups in recruiter-scan order. Evidence is not listed here — it is
   * computed against the live project catalogue, so a group can never claim a
   * project that is no longer published.
   */
  public static final Map<String, List<String>> SKILL_GROUPS = Map.of(
      "Backend", List.of("Spring Boot", "Spring Security", "REST APIs", "JWT Auth", "JDBC",
          "Swagger / OpenAPI", "Microservices"),
      "Data", List.of("MySQL", "PostgreSQL"),
      "ML / AI", List.of("PyTorch", "TensorFlow", "Scikit-learn", "XGBoost"),
      "Computer Vision", List.of("OpenCV", "YOLOv8", "MediaPipe"),
      "Frontend", List.of("React", "Streamlit"));

  /** Display order for the groups above. */
  public static final List<String> GROUP_ORDER =
      List.of("Backend", "Data", "ML / AI", "Computer Vision", "Frontend");
}
