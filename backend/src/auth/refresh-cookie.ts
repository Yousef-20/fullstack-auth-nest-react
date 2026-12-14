import type { CookieOptions, Response } from 'express';
import type { Env } from '../config/env.validation.js';

export const REFRESH_COOKIE = 'refresh_token';

/** The cookie is only ever sent to the auth endpoints, never to the rest of the API. */
const COOKIE_PATH = '/api/auth';

function baseOptions(env: Pick<Env, 'NODE_ENV' | 'COOKIE_SAMESITE'>): CookieOptions {
  return {
    httpOnly: true,
    // SameSite=None is only accepted by browsers together with Secure.
    secure: env.NODE_ENV === 'production' || env.COOKIE_SAMESITE === 'none',
    sameSite: env.COOKIE_SAMESITE,
    path: COOKIE_PATH,
  };
}

export function setRefreshCookie(
  res: Response,
  token: string,
  expires: Date,
  env: Pick<Env, 'NODE_ENV' | 'COOKIE_SAMESITE'>,
): void {
  res.cookie(REFRESH_COOKIE, token, { ...baseOptions(env), expires });
}

export function clearRefreshCookie(
  res: Response,
  env: Pick<Env, 'NODE_ENV' | 'COOKIE_SAMESITE'>,
): void {
  res.clearCookie(REFRESH_COOKIE, baseOptions(env));
}
