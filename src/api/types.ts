/**
 * Domain types for everything the portfolio renders.
 *
 * These are the contract between the UI and whatever supplies the data. They
 * live here rather than in `data/content.ts` so that when the Spring Boot API
 * arrives, the local module can be swapped out without any type moving with it.
 *
 * Rule for this file: a field only exists if there is real evidence for it.
 * Anything that must come from an external API is typed nullable so the UI is
 * forced to handle "we don't know yet" instead of a fabricated placeholder.
 */

export interface Profile {
  name: string;
  /** The single-line role statement, e.g. "Backend / AI Engineer". */
  headline: string;
  roles: string[];
  location: string;
  email: string;
  phone: string;
  socials: {
    github: string;
    linkedin: string;
    leetcode: string;
    instagram: string;
  };
  tagline: string;
}

export interface Education {
  school: string;
  place: string;
  degree: string;
  detail: string;
  period: string;
}

export interface Experience {
  role: string;
  org: string;
  place: string;
  period: string;
  summary: string;
  points: string[];
  /** A short "world" phrase — the mood each memory reconstructs. */
  world: string;
}

/** Visual archetype for a project card. Maps to existing CSS classes. */
export type ProjectForm = 'monolith' | 'capsule' | 'archive';

/** What a project primarily demonstrates. Drives ordering and, later, filtering. */
export type ProjectDomain = 'Backend' | 'AI / ML' | 'Computer Vision' | 'Frontend';

export interface Project {
  /**
   * Stable slug. Added when the REST API was introduced: `GET /api/projects/{id}`
   * needs an identifier, and keying on the title would break the moment a
   * title is edited.
   */
  id: string;
  title: string;
  kind: string;
  period: string;
  domain: ProjectDomain;
  stack: string[];
  problem: string;
  solution: string;
  highlights: string[];
  github?: string;
  /** Only set when a deployed URL is actually known. */
  live?: string;
  form: ProjectForm;
  /**
   * Identifies an interactive demo for this project. Data-driven so the UI
   * never has to branch on a project title.
   */
  playground?: PlaygroundId;
  /**
   * Matches an entry in the architecture data. Absent when no architecture
   * has been documented for this project — the UI then shows no entry point,
   * rather than a button leading to an empty or invented diagram.
   */
  architecture?: string;
}

export type PlaygroundId = 'vakilconnect';

export type SkillGroup =
  | 'Languages'
  | 'Backend'
  | 'Data'
  | 'ML / AI'
  | 'Computer Vision'
  | 'Frontend'
  | 'Tools';

export interface Skill {
  name: string;
  /** The verb — what this tool does in Arsh's hands. */
  does: string;
  group: SkillGroup;
}

export interface Achievement {
  value: number;
  suffix: string;
  label: string;
}

export interface Certification {
  name: string;
  by: string;
}

/**
 * GitHub data.
 *
 * Every count here is `null` until the live integration lands. That is
 * deliberate: the previous version shipped hardcoded follower/repo counts and
 * invented language percentages, and the UI had no way to express "unknown".
 * Typing them nullable makes the honest state unavoidable.
 */
export interface GitHubRepo {
  name: string;
  desc: string;
  lang: string;
  color: string;
  url: string;
  /** ISO timestamp from the API. Null until then — never a hardcoded "today". */
  updatedAt: string | null;
  stars: number | null;
  forks: number | null;
}

export interface GitHubLanguage {
  name: string;
  color: string;
  /** Percentage of code across public repos. Null until computed from the API. */
  share: number | null;
}

export interface GitHubProfile {
  handle: string;
  repoCount: number | null;
  followers: number | null;
  following: number | null;
  languages: GitHubLanguage[];
  repos: GitHubRepo[];
  /**
   * 52 weeks x 7 days of contribution levels (0-4), newest week last.
   * Null until the API provides it. It must never be generated locally —
   * synthetic activity presented as real is exactly what this type prevents.
   */
  contributions: number[][] | null;
}

/**
 * The live GitHub snapshot, served by `GET /api/github`.
 *
 * Mirrors the backend `GitHubDto` field for field. It is a SEPARATE type from
 * `GitHubProfile` above, not a replacement, because the two describe different
 * things: `GitHubProfile` is the local, hand-maintained description of which
 * repositories are worth showing, and this is whatever GitHub says right now.
 *
 * followers / following are absent by design — vanity metrics that say nothing
 * about engineering.
 *
 * `contributions` was absent for the same honest reason the UI used to state:
 * GitHub publishes no REST endpoint for the calendar. It now comes from the
 * authenticated GraphQL API, fetched by the backend. It stays NULLABLE because
 * GraphQL requires a token, so a deployment without one still gets everything
 * else. Null means "not retrieved" — never "no activity".
 */
export interface GitHubSnapshotRepo {
  name: string;
  /** Absent, blank and whitespace-only all arrive here as null. */
  description: string | null;
  htmlUrl: string;
  language: string | null;
  /** Real counts in API mode; null in demo mode, where they are unknown. */
  stars: number | null;
  forks: number | null;
  /** ISO timestamp. Null in demo mode — never a hardcoded "today". */
  updatedAt: string | null;
}

export interface GitHubSnapshotLanguage {
  name: string;
  /** How many repositories have this as their PRIMARY language. */
  repoCount: number;
  /** Percentage OF REPOSITORIES, not of bytes written. See the UI caption. */
  share: number;
}

/** One day of GitHub's contribution calendar. */
export interface ContributionDay {
  /** Plain ISO date (yyyy-MM-dd) in the account's timezone, not a timestamp. */
  date: string;
  count: number;
  /** GitHub's own 0-4 intensity. Not derived from `count`. */
  level: number;
}

export interface Contributions {
  totalContributions: number;
  currentStreak: number;
  longestStreak: number;
  /** Days with at least one contribution. Computed by the backend from `days`. */
  activeDays: number;
  /** Every day in GitHub's "past year" window, oldest first, gaps included. */
  days: ContributionDay[];
}

/**
 * Why the calendar is or is not present.
 *
 * `contributions: null` answered "is there a calendar?" and nothing else, so
 * the UI had to guess the cause — which is how the section came to tell a
 * reader with a working token that a token was needed. The cause now travels
 * with the answer.
 */
export type ContributionStatus =
  | 'OK'
  | 'NO_TOKEN'
  | 'AUTH_FAILED'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE';

export interface GitHubSnapshot {
  username: string;
  profileUrl: string;
  publicRepos: number | null;
  /** When the backend last spoke to GitHub. Null in demo mode: it never did. */
  fetchedAt: string | null;
  repositories: GitHubSnapshotRepo[];
  languages: GitHubSnapshotLanguage[];
  /**
   * Null when the backend has no GitHub token (GraphQL is authenticated-only)
   * or in demo mode. Null is "unavailable", not "zero".
   */
  contributions: Contributions | null;
  /** Always present. Says which kind of "unavailable" a null actually is. */
  contributionsStatus: ContributionStatus;
}

/** Category filters for the engineering journal (Phase 9 UI). */
export type EngineeringCategory =
  | 'Frontend'
  | 'Backend'
  | 'AI'
  | 'Performance'
  | 'Security'
  | 'Architecture';

export interface EngineeringEntry {
  id: string;
  title: string;
  category: EngineeringCategory;
  date: string;
  /**
   * One line, readable in a couple of seconds — what the collapsed row shows.
   * A distillation of the fields below, never a new claim.
   */
  summary: string;
  problem: string;
  context: string;
  investigation: string;
  decision: string;
  tradeoffs: string;
  result: string;
}
