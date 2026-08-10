import { describe, it, expect } from 'vitest';
import {
  getAchievements,
  getCertifications,
  getEducation,
  getEngineeringCategories,
  getEngineeringEntries,
  getEngineeringEntry,
  getEngineeringEntriesByCategory,
  getExperience,
  getGitHubProfile,
  getProfile,
  getProjects,
  getProjectsByDomain,
  getSkillGroups,
  getSkills,
  getSkillsByGroup,
} from '../api';

describe('data-access layer', () => {
  it('returns non-empty data for every accessor', () => {
    expect(getProfile().name).toBe('Arsh Raj');
    expect(getEducation().length).toBeGreaterThan(0);
    expect(getExperience().length).toBeGreaterThan(0);
    expect(getProjects().length).toBeGreaterThan(0);
    expect(getSkills().length).toBeGreaterThan(0);
    expect(getAchievements().length).toBeGreaterThan(0);
    expect(getCertifications().length).toBeGreaterThan(0);
  });

  it('derives skill groups from the data, never returning an empty group', () => {
    const groups = getSkillGroups();
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) {
      expect(getSkillsByGroup(group).length).toBeGreaterThan(0);
    }
  });

  it('assigns every skill to a group that the UI will actually render', () => {
    const groups = new Set(getSkillGroups());
    for (const skill of getSkills()) {
      expect(groups.has(skill.group)).toBe(true);
    }
  });

  it('filters projects by domain without losing any', () => {
    const all = getProjects();
    const domains = [...new Set(all.map((p) => p.domain))];
    const recombined = domains.flatMap((d) => getProjectsByDomain(d));
    expect(recombined).toHaveLength(all.length);
  });
});

describe('portfolio story', () => {
  it('leads with VakilConnect as the first project', () => {
    const projects = getProjects();
    expect(projects[0].title).toBe('VakilConnect');
    expect(projects[0].domain).toBe('Backend');
  });

  it('describes VakilConnect with the stack its repository actually uses', () => {
    const vakil = getProjects().find((p) => p.title === 'VakilConnect');
    expect(vakil).toBeDefined();
    for (const tech of [
      'Java 21',
      'Spring Boot 3.5',
      'Spring Security',
      'JWT',
      'PostgreSQL 16',
      'Flyway',
    ]) {
      expect(vakil!.stack).toContain(tech);
    }
    expect(vakil!.github).toContain('github.com/arshraj1020');
  });

  it('does not claim technologies the repository says are absent', () => {
    const vakil = getProjects().find((p) => p.title === 'VakilConnect')!;
    const stack = vakil.stack.join(' ').toLowerCase();
    // The résumé claims MySQL and Docker. The repository README runs
    // PostgreSQL 16 and lists "No Docker or CI" under Known Limitations, so
    // neither may appear here. See docs/portfolio-architecture.md.
    expect(stack).not.toContain('mysql');
    expect(stack).not.toContain('docker');
  });

  it('surfaces the backend technologies the target roles ask for', () => {
    const names = getSkills().map((s) => s.name);
    for (const tech of [
      'Java',
      'Spring Boot',
      'Spring Security',
      'REST APIs',
      'JWT Auth',
      'Docker',
      'Maven',
      'Postman',
      'PyTorch',
    ]) {
      expect(names).toContain(tech);
    }
  });

  it('gives Backend its own skill group, ranked above the ML groups', () => {
    const groups = getSkillGroups();
    expect(groups).toContain('Backend');
    expect(groups.indexOf('Backend')).toBeLessThan(groups.indexOf('ML / AI'));
  });

  it('uses no proficiency ratings or percentages anywhere in skills', () => {
    for (const skill of getSkills()) {
      expect(skill).not.toHaveProperty('level');
      expect(skill).not.toHaveProperty('percent');
      expect(skill.does).not.toMatch(/\d+\s*%/);
    }
  });
});

describe('GitHub data honesty', () => {
  const github = getGitHubProfile();

  it('reports unknown counts as null rather than inventing them', () => {
    expect(github.repoCount).toBeNull();
    expect(github.followers).toBeNull();
    expect(github.following).toBeNull();
  });

  it('does not ship a locally generated contribution graph', () => {
    expect(github.contributions).toBeNull();
  });

  it('ships no local language breakdown at all', () => {
    // Phase 12: shares are derived by the backend from the whole account.
    // Deriving them locally from a curated subset would produce a different
    // number wearing the same label.
    expect(github.languages).toHaveLength(0);
  });

  it('carries no hardcoded relative timestamps', () => {
    for (const repo of github.repos) {
      expect(repo.updatedAt).toBeNull();
      expect(repo.stars).toBeNull();
    }
  });

  it('links every repository to its own URL, not the profile root', () => {
    for (const repo of github.repos) {
      expect(repo.url).toBe(`https://github.com/${github.handle}/${repo.name}`);
    }
  });

  it('lists only repositories verified to exist on the live account', () => {
    // Four entries were removed in Phase 12 because their existence could not
    // be confirmed. A curated list is only worth having if every entry is real.
    expect(github.repos.map((r) => r.name)).toEqual([
      'vakil-connect',
      'road-incident-detection-system',
      'multiple-disease-prediction',
      'workshop_booking',
    ]);
  });
});

describe('engineering journal seed', () => {
  it('exposes entries with every narrative field populated', () => {
    const entries = getEngineeringEntries();
    expect(entries.length).toBeGreaterThan(0);

    for (const entry of entries) {
      expect(entry.id).toBeTruthy();
      expect(entry.title).toBeTruthy();
      expect(entry.problem).toBeTruthy();
      expect(entry.context).toBeTruthy();
      expect(entry.investigation).toBeTruthy();
      expect(entry.decision).toBeTruthy();
      expect(entry.tradeoffs).toBeTruthy();
      expect(entry.result).toBeTruthy();
    }
  });

  it('uses unique ids so entries can be deep-linked later', () => {
    const ids = getEngineeringEntries().map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('looks up a single entry by id', () => {
    const first = getEngineeringEntries()[0];
    expect(getEngineeringEntry(first.id)).toEqual(first);
    expect(getEngineeringEntry('does-not-exist')).toBeUndefined();
  });

  it('only advertises categories that have entries', () => {
    for (const category of getEngineeringCategories()) {
      expect(getEngineeringEntriesByCategory(category).length).toBeGreaterThan(0);
    }
  });
});
