import type { Request, Response } from 'express';

export const ADMIN_SESSION_COOKIE = 'masjid_jgc_admin_session';
export const ADMIN_SESSION_MAX_AGE_SECONDS = 24 * 60 * 60; // 24 hours

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawValue);
    } catch {
      result[key] = rawValue;
    }
  }

  return result;
}

export function isHttpsRequest(req: Request): boolean {
  const forwardedProtoHeader = req.headers['x-forwarded-proto'];
  if (typeof forwardedProtoHeader === 'string' && forwardedProtoHeader.length > 0) {
    const firstProto = forwardedProtoHeader.split(',')[0]?.trim().toLowerCase();
    if (firstProto === 'https') return true;
    if (firstProto === 'http') return false;
  }

  if (req.secure) return true;
  if (process.env['VERCEL'] === '1') return true;

  const socket = req.socket as { encrypted?: boolean } | undefined;
  return Boolean(socket?.encrypted);
}

export function buildSessionCookie(token: string, req: Request): string {
  const parts = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${ADMIN_SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookie(req: Request): string {
  const parts = [
    `${ADMIN_SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function setSessionCookie(res: Response, token: string, req: Request): void {
  res.append('Set-Cookie', buildSessionCookie(token, req));
}

export function clearSessionCookie(res: Response, req: Request): void {
  res.append('Set-Cookie', buildClearSessionCookie(req));
}
