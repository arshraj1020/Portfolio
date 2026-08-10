import * as local from '../data/content';
import { engineeringEntries } from '../data/engineering';
import type { EngineeringEntry, Profile, Project, SkillGroup } from './types';
import type { Competency, RecruiterLink, RecruiterSummary } from './recruiter-types';

/**
 * Recruiter Mode selectors.
 *
 * These DERIVE from the existing source of truth — there is no second copy of
 * the résumé, the projects, the skills, or the engineering log. If a fact is
 * not in `data/content.ts` or `data/engineering.ts`, Recruiter Mode cannot
 * show it.
 *
 * The deliberate design choice here is EVIDENCE INSTEAD OF RATINGS. A star
 * rating or a percentage is an unfalsifiable self-assessment; "Backend —
 * demonstrated in VakilConnect" is checkable in one click. So competencies
 * carry the projects that actually use them, computed from the project stacks.
 */


/** Order chosen for a recruiter scan: what they are hiring for, first. */
const COMPETENCY_ORDER: SkillGroup[] = [
  'Backend',
  'Data',
  'ML / AI',
  'Computer Vision',
  'Frontend',
];

const FEATURED_COUNT = 3;
const HIGHLIGHT_COUNT = 3;

export function getRecruiterProfile(): Profile {
  return local.profile;
}

/**
 * Loose match between a skill name and a stack entry — the stack records
 * versions ("Spring Boot 3.5") while the skill list does not, and the skill
 * list is sometimes more specific ("JWT Auth" vs "JWT"). Compare both ways.
 */
function mentions(stackEntry: string, skillName: string): boolean {
  const a = stackEntry.toLowerCase();
  const b = skillName.toLowerCase();
  return a.includes(b) || b.includes(a);
}

/**
 * Skill groups that at least one real project demonstrates, each with the
 * projects that demonstrate it. A group nothing can back is omitted rather
 * than listed as an unsupported claim.
 */
export function getCoreCompetencies(): Competency[] {
  const projects = local.projects;

  return COMPETENCY_ORDER.map((group) => {
    const skills = local.skills.filter((s) => s.group === group);
    const evidence = projects
      .filter((p) => p.stack.some((tech) => skills.some((s) => mentions(tech, s.name))))
      .map((p) => p.title);
    return { group, skills: skills.map((s) => s.name), evidence };
  }).filter((c) => c.skills.length > 0 && c.evidence.length > 0);
}

/**
 * The strongest projects. `projects` is already curated strongest-first, so
 * this takes the head of that list rather than inventing a second ranking.
 */
export function getFeaturedProjects(): Project[] {
  return local.projects.slice(0, FEATURED_COUNT);
}

/**
 * A few engineering-log entries, one per category before repeating, so the
 * sample shows range rather than three variations on the same theme.
 */
export function getEngineeringHighlights(): EngineeringEntry[] {
  const seen = new Set<string>();
  const picked: EngineeringEntry[] = [];

  for (const entry of engineeringEntries) {
    if (picked.length === HIGHLIGHT_COUNT) break;
    if (seen.has(entry.category)) continue;
    seen.add(entry.category);
    picked.push(entry);
  }
  for (const entry of engineeringEntries) {
    if (picked.length === HIGHLIGHT_COUNT) break;
    if (!picked.includes(entry)) picked.push(entry);
  }
  return picked;
}

/**
 * Contact and profile links that are ACTUALLY configured.
 *
 * There is deliberately no résumé entry: no résumé file exists in the
 * repository, and inventing `/resume.pdf` would ship a dead link. Drop a PDF
 * into `public/` and add it here.
 */
export function getRecruiterLinks(): RecruiterLink[] {
  const { socials, email } = local.profile;
  const links: RecruiterLink[] = [];

  if (socials.github) links.push({ label: 'GitHub', href: socials.github, external: true });
  if (socials.linkedin) links.push({ label: 'LinkedIn', href: socials.linkedin, external: true });
  if (socials.leetcode) links.push({ label: 'LeetCode', href: socials.leetcode, external: true });
  if (email) links.push({ label: 'Email', href: `mailto:${email}`, external: false });

  return links;
}


/**
 * Demo-mode equivalent of GET /api/recruiter.
 *
 * Assembles the same payload the backend returns, from the same local sources
 * the rest of demo mode uses. Not a second copy of the résumé — every field is
 * derived from `data/content.ts` and `data/engineering.ts`.
 */
export function buildRecruiterSummary(): RecruiterSummary {
  const profile = getRecruiterProfile();
  return {
    name: profile.name,
    headline: profile.headline,
    location: profile.location,
    email: profile.email,
    links: getRecruiterLinks(),
    competencies: getCoreCompetencies(),
    featuredProjects: getFeaturedProjects(),
    engineeringHighlights: getEngineeringHighlights(),
  };
}
