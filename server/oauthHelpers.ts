import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Response } from 'express';

export const SESSION_COOKIE = 'jarvis_github_session';
export const STATE_COOKIE = 'jarvis_github_state';

export function cookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export function setSecureCookie(
  res: Response,
  name: string,
  value: string,
  maxAgeSeconds: number
): void {
  res.append(
    'Set-Cookie',
    `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${Math.max(
      0,
      Math.floor(maxAgeSeconds)
    )}; HttpOnly; Secure; SameSite=Lax`
  );
}

export function clearSecureCookie(res: Response, name: string): void {
  setSecureCookie(res, name, '', 0);
}

export function createOAuthState(): string {
  return randomBytes(32).toString('base64url');
}

export function constantTimeEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left, 'utf8');
  const rightBytes = Buffer.from(right, 'utf8');
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

export function getAppOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    if (
      (url.protocol !== 'https:' && !localHttp) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) return null;
    return url.origin;
  } catch {
    return null;
  }
}
