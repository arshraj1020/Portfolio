import type { ArchitectureProject } from './architecture-types';
import type { EngineeringEntry, GitHubSnapshot, Project } from './types';
import type { RecruiterSummary } from './recruiter-types';

/**
 * HTTP client for the Spring Boot backend.
 *
 * The only module in the app that knows `fetch` exists. Components never reach
 * this directly — they go through the source-aware loaders in `resources.ts`,
 * which decide between the local demo implementation and this client.
 */

export type DataSource = 'demo' | 'api';

/**
 * Which source the app reads from. `demo` unless VITE_DATA_SOURCE is exactly
 * `"api"`, so a typo can never silently point production at a backend that
 * isn't there — and, equally, `api` never silently degrades to demo.
 */
export function getDataSource(): DataSource {
  return import.meta.env.VITE_DATA_SOURCE === 'api' ? 'api' : 'demo';
}

export function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
}

/** Mirrors the backend's single error envelope (see GlobalExceptionHandler). */
export interface ApiErrorBody {
  error: string;
  message: string;
  status: number;
  path?: string;
  timestamp?: string;
  fieldErrors?: Record<string, string>;
}

/**
 * The only error type that escapes this module.
 *
 * Raw fetch rejections, HTML error pages and JSON parse failures are all
 * normalised into this, so nothing internal reaches a component or a user.
 */
export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }

  /** Copy suitable for display. Never the backend's message verbatim. */
  get userMessage(): string {
    switch (this.code) {
      case 'API_NOT_CONFIGURED':
        return 'The API address is not configured.';
      case 'TIMEOUT':
        return 'The server took too long to respond.';
      case 'NETWORK_ERROR':
        return 'Could not reach the server.';
      case 'MALFORMED_RESPONSE':
        return 'The server sent something unexpected.';
      default:
        return this.status === 404 ? 'That item no longer exists.' : 'The server rejected the request.';
    }
  }
}

const DEFAULT_TIMEOUT_MS = 8000;

/** Aborts on caller cancellation OR timeout, whichever comes first. */
function withTimeout(external?: AbortSignal): { signal: AbortSignal; done: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), DEFAULT_TIMEOUT_MS);

  const onAbort = () => controller.abort(external?.reason);
  if (external) {
    if (external.aborted) controller.abort(external.reason);
    else external.addEventListener('abort', onAbort, { once: true });
  }

  return {
    signal: controller.signal,
    done: () => {
      clearTimeout(timer);
      external?.removeEventListener('abort', onAbort);
    },
  };
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new ApiRequestError(0, 'API_NOT_CONFIGURED', 'VITE_API_BASE_URL is not set');
  }

  const { signal: composed, done } = withTimeout(signal);

  try {
    const response = await fetch(`${base}${path}`, {
      signal: composed,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      // Parse the envelope when the server sent one; a proxy or a crash may
      // return HTML instead, which must not be surfaced.
      let body: Partial<ApiErrorBody> = {};
      try {
        body = (await response.json()) as Partial<ApiErrorBody>;
      } catch {
        /* non-JSON error page */
      }
      throw new ApiRequestError(
        response.status,
        typeof body.error === 'string' ? body.error : 'HTTP_ERROR',
        typeof body.message === 'string' ? body.message : `Request failed with ${response.status}`
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new ApiRequestError(response.status, 'MALFORMED_RESPONSE', 'Response was not valid JSON');
    }
  } catch (err) {
    if (err instanceof ApiRequestError) throw err;
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new ApiRequestError(0, 'TIMEOUT', 'The request timed out');
    }
    // A caller-initiated abort is not an error — let it propagate untouched so
    // the hook can distinguish "superseded" from "failed".
    if (signal?.aborted) throw err;
    throw new ApiRequestError(0, 'NETWORK_ERROR', 'Could not reach the API');
  } finally {
    done();
  }
}

export interface HealthResponse {
  status: string;
}

/** Exactly the endpoints the backend implements. Nothing speculative. */
export const api = {
  health: (signal?: AbortSignal) => request<HealthResponse>('/api/health', signal),
  projects: (signal?: AbortSignal) => request<Project[]>('/api/projects', signal),
  project: (id: string, signal?: AbortSignal) =>
    request<Project>(`/api/projects/${encodeURIComponent(id)}`, signal),
  engineering: (signal?: AbortSignal) => request<EngineeringEntry[]>('/api/engineering', signal),
  engineeringByCategory: (category: string, signal?: AbortSignal) =>
    request<EngineeringEntry[]>(`/api/engineering?category=${encodeURIComponent(category)}`, signal),
  engineeringEntry: (id: string, signal?: AbortSignal) =>
    request<EngineeringEntry>(`/api/engineering/${encodeURIComponent(id)}`, signal),
  architecture: (projectId: string, signal?: AbortSignal) =>
    request<ArchitectureProject>(`/api/architecture/${encodeURIComponent(projectId)}`, signal),
  recruiter: (signal?: AbortSignal) => request<RecruiterSummary>('/api/recruiter', signal),
  /**
   * The live GitHub snapshot.
   *
   * Note what is NOT here: no api.github.com URL, no token, no Authorization
   * header. The browser talks to our backend and nothing else — GitHub is
   * reached server-side, where a credential can exist safely.
   */
  github: (signal?: AbortSignal) => request<GitHubSnapshot>('/api/github', signal),
};
