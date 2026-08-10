import type { EngineeringEntry, Project } from './types';

/**
 * The recruiter summary, shaped exactly like the backend's RecruiterDto.
 *
 * CONTRACT NOTE: `Competency.skills` is `string[]`, not `Skill[]`.
 * The backend sends skill NAMES (List<String>) and the UI only ever rendered
 * `.name`, so the frontend was carrying more structure than either side used.
 * Aligning the frontend was the smaller change and gives a leaner wire format;
 * the demo implementation maps its local Skill objects down to names.
 */
export interface Competency {
  group: string;
  skills: string[];
  /** Titles of projects whose stack actually uses something in this group. */
  evidence: string[];
}

export interface RecruiterLink {
  label: string;
  href: string;
  external: boolean;
}

export interface RecruiterSummary {
  name: string;
  headline: string;
  location: string;
  email: string;
  links: RecruiterLink[];
  competencies: Competency[];
  featuredProjects: Project[];
  engineeringHighlights: EngineeringEntry[];
}
