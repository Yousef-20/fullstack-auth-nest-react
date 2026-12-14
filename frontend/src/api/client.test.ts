import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const session = {
  accessToken: 'new-token',
  expiresIn: 900,
  user: { id: '1', email: 'jane@example.com', name: 'Jane', createdAt: '' },
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api client', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('refreshes once on 401 and retries with the new token', async () => {
    const { api, tokenStore } = await import('./client.ts');
    tokenStore.set('expired-token');
    fetchMock
      .mockResolvedValueOnce(json(401, { message: 'expired' }))
      .mockResolvedValueOnce(json(200, session))
      .mockResolvedValueOnce(json(200, session.user));

    await expect(api('/users/me')).resolves.toEqual(session.user);

    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls).toEqual(['/api/users/me', '/api/auth/refresh', '/api/users/me']);
    const retryHeaders = fetchMock.mock.calls[2][1].headers as Headers;
    expect(retryHeaders.get('Authorization')).toBe('Bearer new-token');
  });

  it('shares a single refresh request between concurrent callers', async () => {
    const { refreshSession } = await import('./client.ts');
    fetchMock.mockResolvedValue(json(200, session));

    await Promise.all([refreshSession(), refreshSession(), refreshSession()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('turns API errors into ApiError with the server messages', async () => {
    const { api, ApiError } = await import('./client.ts');
    fetchMock.mockResolvedValue(json(400, { message: ['a', 'b'] }));

    const err = await api('/auth/signup', { method: 'POST', body: '{}' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as InstanceType<typeof ApiError>).messages).toEqual(['a', 'b']);
  });
});
