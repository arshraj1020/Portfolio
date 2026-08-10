import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import Projects from '../chapters/Projects';
import EngineeringLog from '../chapters/EngineeringLog';
import RecruiterMode from '../recruiter/RecruiterMode';
import ArchitectureViewer from '../architecture/ArchitectureViewer';
import {
  ApiRequestError,
  fetchArchitecture,
  fetchEngineeringEntries,
  fetchProjects,
  fetchRecruiterSummary,
  getDataSource,
  getProjects,
} from '../api';

/**
 * Proves the seam actually forks, and that API mode never quietly becomes
 * demo mode.
 *
 * The whole point of Phase 11 is a single dependency direction:
 *
 *   components -> src/api -> [demo | HTTP] -> Spring Boot
 *
 * These tests exercise the fork from both sides: demo must touch the network
 * zero times, and api must go over the wire for every migrated domain and
 * surface failures rather than papering over them with local data.
 */

const noop = () => {};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/** Matches the backend's error envelope exactly. */
const errorEnvelope = (code: string, message: string, status: number) =>
  json({ error: code, message, status, path: '/api/projects', timestamp: '2026-08-10T00:00:00Z' }, status);

const API_PROJECT = {
  id: 'from-the-api',
  title: 'A Project That Only The API Knows',
  kind: 'Backend',
  period: '2026',
  domain: 'Backend',
  stack: ['Java 21', 'Spring Boot 3.5'],
  problem: 'A problem string served over HTTP.',
  solution: 'A solution string served over HTTP.',
  highlights: ['A highlight served over HTTP.'],
  form: 'monolith',
};

function useApiMode() {
  vi.stubEnv('VITE_DATA_SOURCE', 'api');
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080');
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('demo mode', () => {
  it('is the default', () => {
    expect(getDataSource()).toBe('demo');
  });

  it('makes no network call for any migrated domain', async () => {
    await Promise.all([
      fetchProjects(),
      fetchEngineeringEntries(),
      fetchArchitecture('vakilconnect'),
      fetchRecruiterSummary(),
    ]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('renders the Projects chapter without touching fetch', async () => {
    render(<Projects />);
    await screen.findByText(getProjects()[0].title);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a missing architecture the same way the backend would', async () => {
    await expect(fetchArchitecture('no-such-project')).rejects.toMatchObject({
      status: 404,
      code: 'ARCHITECTURE_NOT_FOUND',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('api mode — endpoints', () => {
  it('calls exactly the routes the backend implements', async () => {
    useApiMode();
    // A Response body can only be read once, so build a fresh one per call.
    fetchMock.mockImplementation(() => Promise.resolve(json([])));

    await fetchProjects();
    await fetchEngineeringEntries();
    await fetchArchitecture('vakilconnect');
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
    await fetchRecruiterSummary();

    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      'http://localhost:8080/api/projects',
      'http://localhost:8080/api/engineering',
      'http://localhost:8080/api/architecture/vakilconnect',
      'http://localhost:8080/api/recruiter',
    ]);
  });

  it('passes an abort signal so a superseded request can be cancelled', async () => {
    useApiMode();
    fetchMock.mockResolvedValue(json([]));

    const controller = new AbortController();
    await fetchProjects(controller.signal);

    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
});

describe('api mode — response mapping', () => {
  it('renders data that exists only on the server, proving it is not local', async () => {
    useApiMode();
    fetchMock.mockResolvedValue(json([API_PROJECT]));

    render(<Projects />);

    expect(await screen.findByText(API_PROJECT.title)).toBeInTheDocument();
    // And the local catalogue is nowhere to be seen.
    expect(screen.queryByText('VakilConnect')).not.toBeInTheDocument();
  });

  it('maps the recruiter payload, including skills as plain names', async () => {
    useApiMode();
    fetchMock.mockResolvedValue(
      json({
        name: 'Server Name',
        headline: 'Server Headline',
        location: 'Server City',
        email: 'server@example.com',
        links: [{ label: 'GitHub', href: 'https://example.com/gh', external: true }],
        competencies: [
          { group: 'Backend', skills: ['Spring Boot', 'JWT Auth'], evidence: ['Some Project'] },
        ],
        featuredProjects: [API_PROJECT],
        engineeringHighlights: [],
      })
    );

    render(<RecruiterMode onExit={noop} onExitTo={noop} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Server Name' })).toBeInTheDocument();
    expect(screen.getByText('Server Headline')).toBeInTheDocument();
    // skills is string[] on the wire; the UI must render it without .name
    expect(screen.getByText('Spring Boot · JWT Auth')).toBeInTheDocument();
    expect(screen.getByText(/Used in — Some Project/)).toBeInTheDocument();
  });

  it('renders an architecture document served over HTTP', async () => {
    useApiMode();
    fetchMock.mockResolvedValue(
      json({
        projectId: 'vakilconnect',
        title: 'Served Architecture',
        status: 'from the API',
        summary: 'Summary from the API.',
        source: 'API',
        nodes: [
          {
            id: 'api-node',
            label: 'A Node From The API',
            kind: 'service',
            status: 'implemented',
            responsibility: 'Responsibility from the API.',
            detail: 'Detail from the API.',
          },
        ],
        edges: [],
        views: [
          { id: 'system', name: 'System', summary: 'One layer.', layers: [['api-node']] },
        ],
      })
    );

    render(<ArchitectureViewer projectId="vakilconnect" onClose={noop} />);

    expect(await screen.findByRole('heading', { name: 'Served Architecture' })).toBeInTheDocument();
    expect(screen.getByText('A Node From The API')).toBeInTheDocument();
  });
});

describe('api mode — failures never become demo data', () => {
  it('shows an error instead of the local catalogue on 500', async () => {
    useApiMode();
    fetchMock.mockResolvedValue(errorEnvelope('INTERNAL_ERROR', 'Something went wrong', 500));

    render(<Projects />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load the projects/i);
    expect(screen.queryByText('VakilConnect')).not.toBeInTheDocument();
  });

  it('shows an error instead of the local document on 404', async () => {
    useApiMode();
    fetchMock.mockResolvedValue(
      errorEnvelope('ARCHITECTURE_NOT_FOUND', "No architecture for 'x'", 404)
    );

    render(<ArchitectureViewer projectId="vakilconnect" onClose={noop} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load the architecture/i);
    // The local document must NOT appear as a consolation prize.
    expect(screen.queryByText('Next.js 15 Frontend')).not.toBeInTheDocument();
    expect(screen.getByText('ARCHITECTURE_NOT_FOUND')).toBeInTheDocument();
  });

  it('turns a network failure into a controlled error, not a raw throw', async () => {
    useApiMode();
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    render(<EngineeringLog />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach the server/i);
    expect(screen.getByText('NETWORK_ERROR')).toBeInTheDocument();
  });

  it('does not leak the backend message, an HTML body or a stack trace', async () => {
    useApiMode();
    fetchMock.mockResolvedValue(
      new Response('<html><body><pre>java.lang.RuntimeException: jdbc:postgresql://secret@host</pre></body></html>', {
        status: 500,
        headers: { 'Content-Type': 'text/html' },
      })
    );

    const { container } = render(<Projects />);
    await screen.findByRole('alert');

    expect(container.textContent).not.toContain('jdbc:postgresql');
    expect(container.textContent).not.toContain('RuntimeException');
    expect(container.textContent).not.toContain('<html>');
  });

  it('treats a malformed JSON body as an error rather than empty data', async () => {
    useApiMode();
    fetchMock.mockResolvedValue(
      new Response('not json at all', { status: 200, headers: { 'Content-Type': 'application/json' } })
    );

    await expect(fetchProjects()).rejects.toMatchObject({ code: 'MALFORMED_RESPONSE' });
  });

  it('refuses to guess a base URL when none is configured', async () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'api');
    vi.stubEnv('VITE_API_BASE_URL', '');

    await expect(fetchProjects()).rejects.toMatchObject({ code: 'API_NOT_CONFIGURED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('offers a retry that issues a fresh request', async () => {
    useApiMode();
    fetchMock.mockResolvedValueOnce(errorEnvelope('INTERNAL_ERROR', 'boom', 500));
    fetchMock.mockResolvedValueOnce(json([API_PROJECT]));

    render(<Projects />);
    const retry = await screen.findByRole('button', { name: /try again/i });

    retry.click();

    expect(await screen.findByText(API_PROJECT.title)).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });
});

describe('request hygiene', () => {
  it('does not refetch on re-render', async () => {
    useApiMode();
    fetchMock.mockResolvedValue(json([API_PROJECT]));

    const { rerender } = render(<Projects />);
    await screen.findByText(API_PROJECT.title);

    rerender(<Projects />);
    rerender(<Projects />);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('aborts the in-flight request when the component unmounts', async () => {
    useApiMode();
    let capturedSignal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      capturedSignal = init.signal as AbortSignal;
      return new Promise(() => {}); // never settles
    });

    const { unmount } = render(<Projects />);
    await waitFor(() => expect(capturedSignal).toBeDefined());

    unmount();

    expect(capturedSignal!.aborted).toBe(true);
  });

  it('never reports an aborted request as an error', async () => {
    useApiMode();
    const controller = new AbortController();
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          (init.signal as AbortSignal).addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError'))
          );
        })
    );

    const promise = fetchProjects(controller.signal);
    controller.abort();

    await expect(promise).rejects.not.toBeInstanceOf(ApiRequestError);
  });
});
