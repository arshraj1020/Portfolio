package com.arshraj.portfolio.entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

/**
 * The project catalogue — the one part of the portfolio held in PostgreSQL.
 *
 * It earns a table because it is the record other things will join onto: the
 * GitHub integration will attach live repository data per project, and the AI
 * assistant will retrieve against it. Stack and highlights are ordered value
 * collections owned entirely by the project, so they are @ElementCollection
 * rather than entities of their own.
 *
 * The id is a human-readable slug, not a generated key. It appears in URLs
 * ({@code /api/projects/vakilconnect}) and is referenced by the architecture
 * documents, so a stable, meaningful identifier is worth more than a surrogate.
 */
@Entity
@Table(name = "project")
public class ProjectEntity {

  @Id
  @Column(name = "id", nullable = false, length = 64)
  private String id;

  @Column(name = "title", nullable = false)
  private String title;

  @Column(name = "kind", nullable = false)
  private String kind;

  @Column(name = "period", nullable = false)
  private String period;

  @Column(name = "domain", nullable = false, length = 32)
  private String domain;

  @Column(name = "problem", nullable = false, columnDefinition = "text")
  private String problem;

  @Column(name = "solution", nullable = false, columnDefinition = "text")
  private String solution;

  @Column(name = "github_url")
  private String githubUrl;

  @Column(name = "live_url")
  private String liveUrl;

  @Column(name = "form", nullable = false, length = 32)
  private String form;

  @Column(name = "playground_id", length = 64)
  private String playgroundId;

  @Column(name = "architecture_id", length = 64)
  private String architectureId;

  /** Curated ordering: strongest first. Not alphabetical, not by date. */
  @Column(name = "display_order", nullable = false)
  private int displayOrder;

  @ElementCollection(fetch = FetchType.EAGER)
  @CollectionTable(name = "project_stack", joinColumns = @JoinColumn(name = "project_id"))
  @OrderColumn(name = "position")
  @Column(name = "technology", nullable = false)
  private List<String> stack = new ArrayList<>();

  @ElementCollection(fetch = FetchType.EAGER)
  @CollectionTable(name = "project_highlight", joinColumns = @JoinColumn(name = "project_id"))
  @OrderColumn(name = "position")
  @Column(name = "text", nullable = false, columnDefinition = "text")
  private List<String> highlights = new ArrayList<>();

  protected ProjectEntity() {
    // required by JPA
  }

  public String getId() {
    return id;
  }

  public String getTitle() {
    return title;
  }

  public String getKind() {
    return kind;
  }

  public String getPeriod() {
    return period;
  }

  public String getDomain() {
    return domain;
  }

  public String getProblem() {
    return problem;
  }

  public String getSolution() {
    return solution;
  }

  public String getGithubUrl() {
    return githubUrl;
  }

  public String getLiveUrl() {
    return liveUrl;
  }

  public String getForm() {
    return form;
  }

  public String getPlaygroundId() {
    return playgroundId;
  }

  public String getArchitectureId() {
    return architectureId;
  }

  public int getDisplayOrder() {
    return displayOrder;
  }

  public List<String> getStack() {
    return stack;
  }

  public List<String> getHighlights() {
    return highlights;
  }
}
