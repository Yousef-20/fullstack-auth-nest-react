/**
 * Thin fetch wrapper.
 * - The access token lives in memory only (never localStorage), so XSS cannot
 *   read a long-lived credential; the refresh token is an httpOnly cookie.
 * - On a 401 it refreshes once (single-flight, shared by concurrent calls)
 *   and retries the original request.
 */
export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: User;
}

export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, messages: string[]) {
    super(messages[0] ?? 'Request failed');
    this.name = 'ApiError';
    this.status = status;
    this.messages = messages;
  }
}

const BASE = import.meta.env.VITE_API_URL ?? '/api';

let accessToken: string | null = null;
let refreshInFlight: Promise<AuthResponse | null> | null = null;
let onSessionChange: ((session: AuthResponse | null) => void) | null = null;

export const tokenStore = {
  set: (token: string | null) => {
    accessToken = token;
  },
  get: () => accessToken,
  /** AuthContext subscribes so a background refresh/expiry updates the UI. */
  onChange: (listener: typeof onSessionChange) => {
    onSessionChange = listener;
  },
};

async function parseError(res: Response): Promise<ApiError> {
  let messages = [
    res.status === 429
      ? 'Too many attempts. Please wait a minute and try again.'
      : 'Something went wrong. Please try again.',
  ];
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (res.status !== 429 && body.message) {
      messages = Array.isArray(body.message) ? body.message : [body.message];
    }
  } catch {
    /* non-JSON error body */
  }
  return new ApiError(res.status, messages);
}

async function send(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  return fetch(`${BASE}${path}`, { ...init, headers, credentials: 'include' });
}

async function doRefresh(): Promise<AuthResponse | null> {
  // One retry covers the multi-tab race: another tab may have just rotated the
  // cookie, and the browser already holds the new one.
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include' });
    if (res.ok) {
      const session = (await res.json()) as AuthResponse;
      accessToken = session.accessToken;
      onSessionChange?.(session);
      return session;
    }
    if (res.status !== 401) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  accessToken = null;
  onSessionChange?.(null);
  return null;
}

/** Exchange the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<AuthResponse | null> {
  refreshInFlight ??= doRefresh().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  let res = await send(path, init);

  if (res.status === 401 && retry && accessToken && !path.startsWith('/auth/')) {
    const session = await refreshSession();
    if (session) res = await send(path, init);
  }

  if (!res.ok) throw await parseError(res);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const authApi = {
  signUp: (body: { email: string; name: string; password: string }) =>
    api<AuthResponse>('/auth/signup', { method: 'POST', body: JSON.stringify(body) }),
  signIn: (body: { email: string; password: string }) =>
    api<AuthResponse>('/auth/signin', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => api<void>('/auth/logout', { method: 'POST' }),
  me: () => api<User>('/users/me'),
};
