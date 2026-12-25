// Session uses HttpOnly cookie (primary) with optional in-memory Bearer token fallback
let activeToken: string | null = null;

export function setAdminToken(token: string | null): void {
  activeToken = token;
}

export function getAdminToken(): string | null {
  return activeToken;
}

export function clearAdminToken(): void {
  activeToken = null;
}

export async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (activeToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  });
}
