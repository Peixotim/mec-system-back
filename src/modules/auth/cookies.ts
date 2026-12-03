import type { CookieOptions, Response } from 'express';
import type { IssuedTokens } from './auth.types.js';

export const accessCookie = 'accessToken';
export const refreshCookie = 'refreshToken';
export const accessLifetimeSeconds = 15 * 60;

const base: CookieOptions = { httpOnly: true, secure: true, sameSite: 'lax' };
const accessOptions: CookieOptions = { ...base, path: '/api' };
// The refresh token only travels to the routes that use it.
const refreshOptions: CookieOptions = { ...base, path: '/api/auth' };

export function setAuthCookies(response: Response, tokens: IssuedTokens) {
  response.cookie(accessCookie, tokens.accessToken, {
    ...accessOptions,
    maxAge: accessLifetimeSeconds * 1000,
  });
  if (!tokens.refreshToken) return;
  response.cookie(refreshCookie, tokens.refreshToken, {
    ...refreshOptions,
    maxAge: tokens.refreshMaxAgeMs,
  });
}

export function clearAuthCookies(response: Response) {
  response.clearCookie(accessCookie, accessOptions);
  response.clearCookie(refreshCookie, refreshOptions);
}
