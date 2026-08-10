import { ARCHITECTURE_PROJECT_IDS } from './architecture-manifest';
import { api, ApiRequestError, getDataSource } from './http';
import { getProjects as getLocalProjects } from './portfolio';
import type { ArchitectureProject } from './architecture-types';
import type { EngineeringEntry, GitHubSnapshot, Project } from './types';
import type { RecruiterSummary } from './recruiter-types';

/**
 * Source-aware loaders — the fork in the road.
 *
 *   components -> src/api -> [ demo implementation | HTTP client ] -> Spring Boot
 *
 * Both branches return promises so components have ONE code path. Demo mode
 * resolves from local data; API mode goes over the wire. A component cannot
 * tell the difference, and must not try.
 *
 * There is deliberately NO fallback from api to demo. If the backend is
 * unreachable in API mode the error surfaces — a portfolio that silently
 * serves stale local data while claiming to be API-backed is worse than one
 * that says it is broken.
 *
 * Only these four domains have backend endpoints. Profile, skills, education,
 * experience, achievements, certifications and GitHub have none, so they stay
 * local in BOTH modes — that is scope, not fallback.
 *
 * WHY THE DEMO BRANCHES USE DYNAMIC IMPORT
 *
 * This module is reached from the Projects chapter, which is eager. A static
 * import of the engineering and architecture datasets would therefore pull
 * ~24 KB of prose onto the critical path for every visitor — measured at
 * +9.3 KB gzip, undoing the lazy-loading work of earlier phases. Importing
 * them inside the demo branch keeps them in their own chunks, and means API
 * mode never even downloads the demo data it must not fall back to.
 */

const isApi = () => getDataSource() === 'api';

/** Local content is unavoidably eager (the hero and skills chapters need it). */
export function fetchProjects(signal?: AbortSignal): Promise<Project[]> {
  return isApi() ? api.projects(signal) : Promise.resolve(getLocalProjects());
}

export async function fetchEngineeringEntries(
  signal?: AbortSignal
): Promise<EngineeringEntry[]> {
  if (isApi()) return api.engineering(signal);
  const { getEngineeringEntries } = await import('./engineering');
  return getEngineeringEntries();
}

/**
 * Architecture for one project. There is no "list architectures" endpoint, so
 * the set of documented projects comes from the manifest in both modes and
 * only the document itself is fetched.
 */
export async function fetchArchitecture(
  projectId: string,
  signal?: AbortSignal
): Promise<ArchitectureProject> {
  if (isApi()) return api.architecture(projectId, signal);

  const { getArchitecture } = await import('./architecture');
  const local = getArchitecture(projectId);
  if (!local) {
    // Mirrors the backend's 404 so both modes fail identically.
    throw new ApiRequestError(
      404,
      'ARCHITECTURE_NOT_FOUND',
      `No architecture for '${projectId}'`
    );
  }
  return local;
}

export async function fetchRecruiterSummary(
  signal?: AbortSignal
): Promise<RecruiterSummary> {
  if (isApi()) return api.recruiter(signal);
  const { buildRecruiterSummary } = await import('./recruiter');
  return buildRecruiterSummary();
}

/**
 * The GitHub snapshot.
 *
 * API mode returns whatever GitHub said within the last cache window. Demo
 * mode returns the SAME SHAPE built from the local repository list, with every
 * volatile field null — star counts, timestamps and the repository total are
 * things only GitHub knows, and demo mode does not know them.
 *
 * The alternative would be to call api.github.com from the browser. That needs
 * either no token (60 requests/hour shared by every visitor's IP) or a token
 * shipped in the bundle, which is not a token any more. The backend holds it.
 */
export async function fetchGitHubSnapshot(signal?: AbortSignal): Promise<GitHubSnapshot> {
  if (isApi()) return api.github(signal);
  const { buildDemoGitHubSnapshot } = await import('./github');
  return buildDemoGitHubSnapshot();
}

/** Projects with a documented architecture. Manifest-driven, same in both modes. */
export function getArchitectureProjectIds(): readonly string[] {
  return ARCHITECTURE_PROJECT_IDS;
}
