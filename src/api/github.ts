import { getGitHubProfile } from './portfolio';
import type { GitHubSnapshot } from './types';

/**
 * The demo-mode GitHub snapshot.
 *
 * Built from the hand-maintained local repository list so the chapter renders
 * something real without a backend. Every field GitHub owns — star counts,
 * fork counts, last-updated timestamps, the public repository total — is null,
 * because in demo mode nobody has asked GitHub anything.
 *
 * `languages` is EMPTY here rather than a plausible-looking list. The API
 * derives shares by counting primary languages across the account; deriving
 * them from a curated subset would produce a different number wearing the same
 * label, which is the kind of quietly-wrong statistic this phase exists to
 * remove.
 *
 * Loaded through a dynamic import from `resources.ts`, so API mode never
 * downloads it.
 */
export function buildDemoGitHubSnapshot(): GitHubSnapshot {
  const local = getGitHubProfile();

  return {
    username: local.handle,
    profileUrl: `https://github.com/${local.handle}`,
    publicRepos: null,
    fetchedAt: null,
    languages: [],
    // Demo mode has no backend, and the calendar exists only behind an
    // authenticated GraphQL call. Null renders as "unavailable"; a fabricated
    // year of squares is exactly what this project removed in Phase 1.
    contributions: null,
    // Demo mode has no backend at all, so there is nothing to authenticate
    // with — the same honest state as a backend without a token.
    contributionsStatus: 'NO_TOKEN' as const,
    repositories: local.repos.map((repo) => ({
      name: repo.name,
      description: repo.desc,
      htmlUrl: repo.url,
      language: repo.lang,
      stars: repo.stars,
      forks: repo.forks,
      updatedAt: repo.updatedAt,
    })),
  };
}
