import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import GitHub from '../chapters/GitHub';
import { fetchGitHubSnapshot, getGitHubProfile } from '../api';

/**
 * Phase 12 — the GitHub chapter, in both modes, plus the security properties
 * that matter more than any of the rendering.
 *
 * The single most important assertion in this file is that no GitHub token can
 * exist in browser code. Everything else is presentation.
 */

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const errorEnvelope = (code: string, message: string, status: number) =>
  json({ error: code, message, status, path: '/api/github', timestamp: '2026-08-10T00:00:00Z' }, status);

const SNAPSHOT = {
  username: 'arshraj1020',
  profileUrl: 'https://github.com/arshraj1020',
  publicRepos: 15,
  fetchedAt: '2026-08-10T12:00:00Z',
  repositories: [
    {
      name: 'a-repo-only-the-api-knows',
      description: 'Served over HTTP.',
      htmlUrl: 'https://github.com/arshraj1020/a-repo-only-the-api-knows',
      language: 'Java',
      stars: 7,
      forks: 2,
      updatedAt: '2026-08-01T10:00:00Z',
    },
    {
      name: 'undescribed',
      description: null,
      htmlUrl: 'https://github.com/arshraj1020/undescribed',
      language: null,
      stars: 0,
      forks: 0,
      updatedAt: '2026-07-01T10:00:00Z',
    },
  ],
  languages: [
    { name: 'Java', repoCount: 2, share: 67 },
    { name: 'Python', repoCount: 1, share: 33 },
  ],
  contributionsStatus: 'OK' as const,
  contributions: {
    totalContributions: 9,
    currentStreak: 3,
    longestStreak: 12,
    activeDays: 3,
    days: [
      { date: '2026-08-06', count: 2, level: 1 },
      { date: '2026-08-07', count: 3, level: 3 },
      { date: '2026-08-08', count: 4, level: 4 },
      { date: '2026-08-09', count: 0, level: 0 },
    ],
  },
};

/** The same snapshot from a backend with no GitHub token configured. */
const SNAPSHOT_NO_TOKEN = {
  ...SNAPSHOT,
  contributions: null,
  contributionsStatus: 'NO_TOKEN' as const,
};

/** A backend WITH a token that GitHub rejected. Repos still load. */
const SNAPSHOT_AUTH_FAILED = {
  ...SNAPSHOT,
  contributions: null,
  contributionsStatus: 'AUTH_FAILED' as const,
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

describe('the browser never holds a GitHub credential', () => {
  /**
   * Every source file that can end up in the browser bundle, read as text.
   *
   * `import.meta.glob` rather than node:fs so the check needs no @types/node
   * and no new dependency, and so it walks exactly what Vite would bundle.
   */
  /**
   * Comments are stripped before scanning.
   *
   * Not to make the tests pass — this codebase documents these rules in the
   * files they govern, so `api.github.com` and `Authorization` appear in prose
   * explaining why they must never appear in code. A scan that cannot tell the
   * two apart would force the explanations to be deleted, which is a worse
   * outcome than the check catching one fewer thing.
   */
  const stripComments = (text: string) =>
    text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  const sources = (
    Object.entries(
      import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
    ) as Array<[string, string]>
  )
    .filter(([path]) => !path.includes('/test/'))
    .map(([path, text]) => [path, stripComments(text)] as [string, string]);

  const envTemplate = Object.values(
    import.meta.glob('../../.env.example', { query: '?raw', import: 'default', eager: true })
  )[0] as string;

  it('reads a non-trivial number of source files, so the checks below mean something', () => {
    // Guards against the glob silently matching nothing, which would make
    // every assertion in this block vacuously true.
    expect(sources.length).toBeGreaterThan(20);
  });

  it('defines no VITE_GITHUB_TOKEN anywhere in browser code', () => {
    // Vite inlines every VITE_-prefixed variable into the bundle at build time.
    // A token exposed that way is not a secret, it is a published string, so
    // the variable must not exist even as a reference.
    for (const [path, text] of sources) {
      expect(text, path).not.toContain('VITE_GITHUB_TOKEN');
    }
  });

  it('never reads a token, secret or key from the environment under any name', () => {
    for (const [path, text] of sources) {
      expect(text, path).not.toMatch(/import\.meta\.env\.[A-Z_]*TOKEN/);
      expect(text, path).not.toMatch(/import\.meta\.env\.[A-Z_]*SECRET/);
      expect(text, path).not.toMatch(/import\.meta\.env\.[A-Z_]*(API_KEY|APIKEY)/);
    }
  });

  it('sends no Authorization header from the browser', () => {
    for (const [path, text] of sources) {
      expect(text, path).not.toMatch(/['"`]Authorization['"`]/);
    }
  });

  it('never calls api.github.com directly', () => {
    // GitHub is reached by the backend. A direct call from the browser would
    // either be unauthenticated — 60 requests/hour, shared across every
    // visitor's IP — or authenticated with a token that is now public.
    for (const [path, text] of sources) {
      expect(text, path).not.toContain('api.github.com');
    }
  });

  it('keeps .env.example free of any real credential', () => {
    expect(envTemplate).toBeTruthy();
    expect(envTemplate).not.toMatch(/ghp_[A-Za-z0-9]/);
    expect(envTemplate).not.toMatch(/github_pat_[A-Za-z0-9]/);
    // No DEFINITION of the variable. The template does mention the name, in a
    // comment explaining why it must never exist — which is the opposite of a
    // leak, and worth keeping.
    expect(envTemplate).not.toMatch(/^\s*VITE_GITHUB_TOKEN\s*=/m);
  });
});

describe('demo mode', () => {
  it('builds the snapshot locally without touching the network', async () => {
    const snapshot = await fetchGitHubSnapshot();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(snapshot.username).toBe('arshraj1020');
    expect(snapshot.repositories).toHaveLength(getGitHubProfile().repos.length);
  });

  it('reports every volatile figure as unknown rather than guessing', async () => {
    const snapshot = await fetchGitHubSnapshot();

    expect(snapshot.publicRepos).toBeNull();
    expect(snapshot.fetchedAt).toBeNull();
    expect(snapshot.languages).toHaveLength(0);
    for (const repo of snapshot.repositories) {
      expect(repo.stars).toBeNull();
      expect(repo.updatedAt).toBeNull();
    }
  });

  it('renders em dashes in place of the counts it does not have', async () => {
    render(<GitHub />);

    expect(await screen.findByText('public repositories')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/not available in demo mode/i)).toBeInTheDocument();
  });
});

describe('api mode', () => {
  it('reads the snapshot from our backend, not from GitHub', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    await fetchGitHubSnapshot();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:8080/api/github');
    expect(String(fetchMock.mock.calls[0][0])).not.toContain('github.com');
  });

  it('renders repositories that exist only on the server', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    render(<GitHub />);

    expect(await screen.findByText('a-repo-only-the-api-knows')).toBeInTheDocument();
    expect(screen.getByText('★ 7')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    // The local catalogue must be nowhere in sight.
    expect(screen.queryByText('vakil-connect')).not.toBeInTheDocument();
  });

  it('says a missing description is missing instead of leaving a gap', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    render(<GitHub />);

    expect(await screen.findByText(/no description on github/i)).toBeInTheDocument();
  });

  it('labels the language bar as repositories, never as code written', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    render(<GitHub />);

    expect(await screen.findByText(/not a percentage of code written/i)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /share of repositories by primary language/i })
    ).toBeInTheDocument();
  });

  it('shows when the data was last synced, so a cached figure can be read honestly', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    render(<GitHub />);

    expect(await screen.findByText('last synced with GitHub')).toBeInTheDocument();
  });
});

describe('failure handling', () => {
  it('shows a scoped error instead of the local list when GitHub is down', async () => {
    useApiMode();
    fetchMock.mockImplementation(() =>
      Promise.resolve(errorEnvelope('GITHUB_UNAVAILABLE', 'GitHub could not be reached', 503))
    );

    render(<GitHub />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/could not load github activity/i);
    expect(screen.getByText('GITHUB_UNAVAILABLE')).toBeInTheDocument();
    // No consolation prize from local data.
    expect(screen.queryByText('vakil-connect')).not.toBeInTheDocument();
  });

  it('keeps the section heading and profile link usable during an outage', async () => {
    useApiMode();
    fetchMock.mockImplementation(() =>
      Promise.resolve(errorEnvelope('GITHUB_RATE_LIMITED', 'Rate limited', 503))
    );

    render(<GitHub />);
    await screen.findByRole('alert');

    // A third-party outage degrades one section; it does not blank it.
    expect(screen.getByRole('heading', { name: /github \/ arshraj1020/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open profile/i })).toBeInTheDocument();
  });

  it('offers a retry that issues a fresh request', async () => {
    useApiMode();
    fetchMock.mockImplementationOnce(() =>
      Promise.resolve(errorEnvelope('GITHUB_UNAVAILABLE', 'down', 503))
    );
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    render(<GitHub />);
    const retry = await screen.findByRole('button', { name: /try again/i });

    retry.click();

    expect(await screen.findByText('a-repo-only-the-api-knows')).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it('does not leak the backend message or a stack trace into the page', async () => {
    useApiMode();
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response('<html><pre>java.lang.RuntimeException: Bearer ghp_realtoken</pre></html>', {
          status: 500,
          headers: { 'Content-Type': 'text/html' },
        })
      )
    );

    const { container } = render(<GitHub />);
    await screen.findByRole('alert');

    expect(container.textContent).not.toContain('ghp_');
    expect(container.textContent).not.toContain('RuntimeException');
    expect(container.textContent).not.toContain('Bearer');
  });
});

describe('contribution graph', () => {
  /**
   * The value shown beside a given label.
   *
   * Scoped rather than looked up by bare number, because two stats legitimately
   * share a value here — a 3-day current streak alongside 3 active days. A
   * `getByText('3')` would be ambiguous, and making the fixture avoid the
   * collision would be testing a coincidence instead of the UI.
   */
  const statValue = (label: RegExp) =>
    screen.getByText(label).parentElement?.querySelector('.gh__statv')?.textContent;

  it('renders the real calendar, streaks and totals from the backend', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    render(<GitHub />);

    await screen.findByText(/contributions in the past year/i);
    expect(statValue(/contributions in the past year/i)).toBe('9');
    expect(statValue(/days current streak/i)).toBe('3');
    expect(statValue(/days longest streak/i)).toBe('12');
  });

  it('counts active days from the same array the grid renders', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    render(<GitHub />);

    // Computed by the backend from the same array the grid renders, so the
    // figure beside the graph cannot drift from the graph.
    await screen.findByText('active days');
    expect(statValue(/active days/i)).toBe('3');
  });

  it('renders one cell per real day, with GitHub own intensity levels', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    const { container } = render(<GitHub />);
    await screen.findByText('active days');

    // Four real days plus weekday padding, all inside the grid.
    const cells = container.querySelectorAll('.contrib__grid .contrib__cell');
    expect(cells.length).toBeGreaterThanOrEqual(4);

    // Each real day carries a human-readable title, so hovering a square says
    // what it means without any tooltip state.
    expect(container.querySelector('[title="4 contributions on Aug 8, 2026"]')).toBeTruthy();
    expect(container.querySelector('[title="0 contributions on Aug 9, 2026"]')).toBeTruthy();
  });

  it('labels the grid with the real total for screen readers', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT)));

    render(<GitHub />);

    expect(
      await screen.findByRole('img', { name: /9 github contributions in the past year/i })
    ).toBeInTheDocument();
  });

  it('says why it has no data instead of drawing a convincing year', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT_NO_TOKEN)));

    render(<GitHub />);

    // GraphQL is authenticated-only, so a backend with no token gets
    // everything else and an honest gap here.
    expect(await screen.findByText(/no token configured/i)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /contribution activity unavailable/i })
    ).toBeInTheDocument();
  });

  it('names a REJECTED token differently from a missing one', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT_AUTH_FAILED)));

    render(<GitHub />);

    // The bug this fixes: one generic sentence covered every cause and named
    // the wrong one, telling a reader with a working token to configure a
    // token. Each cause now says something true.
    expect(await screen.findByText(/github rejected the configured token/i)).toBeInTheDocument();
    expect(screen.queryByText(/no token configured/i)).not.toBeInTheDocument();
  });

  it('keeps the repositories when only the calendar failed', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT_AUTH_FAILED)));

    render(<GitHub />);

    // A GraphQL failure used to 503 the whole endpoint, so the REST data that
    // had already loaded disappeared with it. One optional call failing must
    // cost exactly the part that depends on it.
    expect(await screen.findByText('a-repo-only-the-api-knows')).toBeInTheDocument();
    expect(screen.getByText('public repositories')).toBeInTheDocument();
  });

  it('shows no streak numbers at all when the calendar is unavailable', async () => {
    useApiMode();
    fetchMock.mockImplementation(() => Promise.resolve(json(SNAPSHOT_NO_TOKEN)));

    render(<GitHub />);
    await screen.findByText(/authenticated graphql api/i);

    // Null is "not retrieved", never "zero". Rendering 0-day streaks would be
    // a confident claim about a year of silence that nobody made.
    expect(screen.queryByText(/current streak/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/longest streak/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/contributions in the past year/i)).not.toBeInTheDocument();
  });

  it('is absent in demo mode rather than fabricated', async () => {
    const snapshot = await fetchGitHubSnapshot();

    expect(snapshot.contributions).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
