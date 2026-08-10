import type { ArchitectureProject, EngineeringEntry, Project } from './index';

/**
 * HTTP client for the Spring Boot backend.
 *
 * STATUS: prepared, not switched on. The UI still reads the local source
 * through the synchronous selectors in `portfolio.ts` and friends. Converting
 * the components to async — with the loading, error and empty states that
 * implies — is its own phase, and doing it in the same change as introducing
 * the backend would make a regression impossible to attribute.
 *
 * What exists here is the other half of the seam: typed functions whose return
 * shapes already match the DTOs the backend emits, so the switchover becomes a
 * change of implementation rather than a change of contract.
 */

export type DataSource = 'demo' | 'api';

/**
 * Which source the app should read from. `demo` unless explicitly configured
 * otherwise, so a missing or unreachable backend can never take the site down.
 */
export function getDataSource(): DataSource {
  const configured = import.meta.env.VITE_DATA_SOURCE;
  return configured === 'api' ? 'api' : 'demo';
}

export function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
}

/** Mirrors the backend's single error envelope. */
export interface ApiErrorBody {
  error: string;
  message: string;
  status: number;
  path?: string;
  timestamp?: string;
  fieldErrors?: Record<string, string>;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

const DEFAULT_TIMEOUT_MS = 8000;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new ApiRequestError(0, 'API_NOT_CONFIGURED', 'VITE_API_BASE_URL is not set');
  }

  // Always bounded: a hanging backend must not leave the UI in a permanent
  // loading state.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(`${base}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...(init?.headers ?? {}) },
    });

    if (!response.ok) {
      // Parse the envelope when the server sent one; fall back to the status.
      let body: Partial<ApiErrorBody> = {};
      try {
        body = (await response.json()) as Partial<ApiErrorBody>;
      } catch {
        // non-JSON error page
      }
      throw new ApiRequestError(
        response.status,
        body.error ?? 'HTTP_ERROR',
        body.message ?? `Request failed with ${response.status}`
      );
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiRequestError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiRequestError(0, 'TIMEOUT', 'The request timed out');
    }
    throw new ApiRequestError(0, 'NETWORK_ERROR', 'Could not reach the API');
  } finally {
    clearTimeout(timer);
  }
}

export interface HealthResponse {
  status: string;
}

export const api = {
  health: () => request<HealthResponse>('/api/health'),
  projects: () => request<Project[]>('/api/projects'),
  project: (id: string) => request<Project>(`/api/projects/${encodeURIComponent(id)}`),
  engineering: () => request<EngineeringEntry[]>('/api/engineering'),
  engineeringEntry: (id: string) =>
    request<EngineeringEntry>(`/api/engineering/${encodeURIComponent(id)}`),
  architecture: (projectId: string) =>
    request<ArchitectureProject>(`/api/architecture/${encodeURIComponent(projectId)}`),
};
