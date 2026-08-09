import * as local from '../data/content';
import type {
  Achievement,
  Certification,
  Education,
  Experience,
  GitHubProfile,
  Profile,
  Project,
  ProjectDomain,
  Skill,
  SkillGroup,
} from './types';

/**
 * The data-access seam.
 *
 * Components call these functions and never import `data/content.ts`. Today
 * every function returns local data synchronously. When the Spring Boot API
 * lands, only this file changes: the bodies become `fetch` calls and the return
 * types become promises, at which point the components adopt loading and error
 * states — which Phase 3 already plans for.
 *
 * Two deliberate non-goals:
 *   - No React Context. This is data, not shared mutable state.
 *   - No data-fetching library. One `fetch` wrapper will be enough.
 */

export function getProfile(): Profile {
  return local.profile;
}

export function getEducation(): Education[] {
  return local.education;
}

export function getExperience(): Experience[] {
  return local.experience;
}

export function getProjects(): Project[] {
  return local.projects;
}

/** Projects for a single domain, preserving the curated order. */
export function getProjectsByDomain(domain: ProjectDomain): Project[] {
  return local.projects.filter((p) => p.domain === domain);
}

export function getSkills(): Skill[] {
  return local.skills;
}

/**
 * Skills for one group. Returns them in declaration order, which is curated —
 * the UI should not re-sort.
 */
export function getSkillsByGroup(group: SkillGroup): Skill[] {
  return local.skills.filter((s) => s.group === group);
}

/**
 * Groups that actually contain at least one skill, in a fixed display order.
 * Derived rather than hardcoded so adding a skill cannot produce an empty
 * column or a silently missing group.
 */
export function getSkillGroups(): SkillGroup[] {
  const order: SkillGroup[] = [
    'Languages',
    'Backend',
    'Data',
    'ML / AI',
    'Computer Vision',
    'Frontend',
    'Tools',
  ];
  return order.filter((group) => local.skills.some((s) => s.group === group));
}

export function getAchievements(): Achievement[] {
  return local.achievements;
}

export function getCertifications(): Certification[] {
  return local.certifications;
}

/**
 * GitHub profile data.
 *
 * Note the nullable fields on the returned type. Until the live integration
 * exists, counts, language shares, timestamps, and the contribution graph are
 * all `null`, and the UI is expected to render an honest "unknown" rather than
 * a stand-in number.
 */
export function getGitHubProfile(): GitHubProfile {
  return local.github;
}
