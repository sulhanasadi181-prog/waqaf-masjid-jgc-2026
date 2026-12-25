import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { adminUsers } from '../db/schema.ts';
import { verifySessionToken } from '../lib/password.ts';
import { ADMIN_SESSION_COOKIE, parseCookies } from '../lib/sessionCookie.ts';

export interface AuthRequest extends Request {
  adminRecord?: {
    id: number;
    email: string;
    displayName: string;
    uid: string;
  };
}

function extractSessionToken(req: Request): string | null {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_SESSION_COOKIE]?.trim();
  if (cookieToken) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice('Bearer '.length).trim();
    if (bearerToken) return bearerToken;
  }

  return null;
}

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');

  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Sesi admin tidak ditemukan. Silakan masuk terlebih dahulu.' });
    return;
  }

  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' });
    return;
  }

  try {
    const existing = await db
      .select({
        id: adminUsers.id,
        email: adminUsers.email,
        displayName: adminUsers.displayName,
      })
      .from(adminUsers)
      .where(eq(adminUsers.id, session.adminId))
      .limit(1);

    if (!existing.length) {
      res.status(401).json({ error: 'Akun admin tidak lagi aktif.' });
      return;
    }

    req.adminRecord = {
      id: existing[0].id,
      email: existing[0].email,
      displayName: existing[0].displayName || 'Admin Masjid JGC',
      uid: `admin:${existing[0].id}`,
    };
    next();
  } catch (error) {
    console.error('Admin verification error:', error);
    res.status(500).json({ error: 'Gagal memverifikasi sesi admin.' });
  }
};
