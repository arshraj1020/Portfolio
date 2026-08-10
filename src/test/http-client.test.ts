import { describe, it, expect, vi, afterEach } from 'vitest';
import { ApiRequestError, api, getDataSource } from '../api';

/**
 * The HTTP client is wired but the UI does not consume it yet. These tests
 * pin the two things that matter for the eventual switchover: the demo source
 * stays the default, and API failures surface as a typed error rather than an
 * unhandled rejection.
 */
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('data source configuration', () => {
  it('defaults to the local demo source', () => {
    expect(getDataSource()).toBe('demo');
  });

  it('only switches to the API on an exact opt-in', () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'api');
    expect(getDataSource()).toBe('api');

    vi.stubEnv('VITE_DATA_SOURCE', 'API');
    expect(getDataSource()).toBe('demo');
  });
});

describe('http client', () => {
  it('refuses to call an unconfigured base URL', async () => {
    await expect(api.health()).rejects.toBeInstanceOf(ApiRequestError);
    await expect(api.health()).rejects.toMatchObject({ code: 'API_NOT_CONFIGURED' });
  });

  it('requests the expected path and returns the parsed body', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080');
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: 'UP' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.health()).resolves.toEqual({ status: 'UP' });
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:8080/api/health');
  });

  it('surfaces the backend error envelope as a typed error', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          { error: 'PROJECT_NOT_FOUND', message: 'No project with id "nope"', status: 404 },
          404
        )
      )
    );

    await expect(api.project('nope')).rejects.toMatchObject({
      status: 404,
      code: 'PROJECT_NOT_FOUND',
    });
  });

  it('turns a network failure into a typed error rather than a raw throw', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(api.projects()).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('escapes path parameters', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080');
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}));
    vi.stubGlobal('fetch', fetchMock);

    await api.architecture('a b/c');
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:8080/api/architecture/a%20b%2Fc');
  });
});
