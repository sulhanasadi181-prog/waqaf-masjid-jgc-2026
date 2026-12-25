import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import multer from 'multer';
import { z } from 'zod';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  adminUsers,
  auditLogs,
  donationPackages,
  donations,
  expenses,
  monthlyReports,
  progressMedia,
  progressUpdates,
  siteSettings,
} from './src/db/schema.ts';
import { requireAdmin, type AuthRequest } from './src/middleware/auth.ts';
import {
  hashPassword,
  safeStringEqual,
  signSessionToken,
  verifyPassword,
} from './src/lib/password.ts';
import { clearSessionCookie, setSessionCookie } from './src/lib/sessionCookie.ts';
import {
  StorageNotConfiguredError,
  ensureLocalUploadDirs,
  getPublicUploadDir,
  isLocalStorageAllowed,
  isVercelRuntime,
  readPrivateFile,
  savePrivateFile,
  savePublicFile,
} from './src/lib/storage.ts';
import { RAB_DIVISIONS } from './src/lib/constants.ts';

const isProd = process.env['NODE_ENV'] === 'production';
const isVercel = isVercelRuntime();
const PORT = Number(process.env['PORT'] || 3000);

const ALLOWED_PROOF_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function createSafeUploader(mimeMap: Record<string, string>, maxMb = 5) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMb * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!mimeMap[file.mimetype]) {
        cb(new Error('Format file tidak didukung. Gunakan JPG, PNG, WebP, atau PDF.'));
        return;
      }
      cb(null, true);
    },
  });
}

const uploadPrivateProof = createSafeUploader(ALLOWED_PROOF_MIMES, 5);
const uploadPublicImage = createSafeUploader(ALLOWED_IMAGE_MIMES, 5);
const uploadPublicReport = createSafeUploader(ALLOWED_PROOF_MIMES, 8);

function csvSafeCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  str = str.replace(/"/g, '""');
  return `"${str}"`;
}

async function writeAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  tableName: string;
  recordId: string | number;
  action: string;
  diff?: unknown;
}) {
  try {
    await db.insert(auditLogs).values({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      tableName: params.tableName,
      recordId: String(params.recordId),
      action: params.action,
      diffJson: params.diff ? JSON.stringify(params.diff) : null,
    });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}

// Zod validation schemas
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthRegex = /^\d{4}-\d{2}$/;

const donationSchema = z.object({
  packageId: z.number().int().positive().nullable().optional(),
  donorInitials: z.string().trim().min(1, 'Inisial wajib diisi').max(24, 'Maksimal 24 karakter'),
  internalDonorName: z.string().trim().max(120).nullable().optional(),
  internalDonorContact: z.string().trim().max(60).nullable().optional(),
  channel: z.enum(['qris', 'transfer', 'cash']),
  amountIdr: z.number().int().positive('Nominal harus lebih dari Rp0').max(100_000_000_000),
  donatedAt: z.string().regex(dateRegex, 'Format tanggal YYYY-MM-DD'),
  status: z.enum(['pending', 'verified', 'rejected']).default('pending'),
  isPublished: z.boolean().default(false),
  proofPath: z.string().max(255).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

const expenseSchema = z.object({
  rabDivision: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(240),
  vendorName: z.string().trim().min(2).max(160),
  invoiceNumber: z.string().trim().max(80).nullable().optional(),
  amountIdr: z.number().int().positive('Nominal harus lebih dari Rp0').max(100_000_000_000),
  spentAt: z.string().regex(dateRegex, 'Format tanggal YYYY-MM-DD'),
  status: z.enum(['draft', 'approved', 'paid']).default('draft'),
  isPublished: z.boolean().default(false),
  proofPath: z.string().max(255).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

const progressUpdateSchema = z.object({
  title: z.string().trim().min(3).max(200),
  phaseLabel: z.string().trim().min(2).max(100),
  category: z.enum(['paviliun_putra', 'paviliun_putri', 'disabilitas', 'reuse_tank', 'dokumentasi']),
  completionPct: z.number().int().min(0).max(100),
  summary: z.string().trim().min(5).max(2000),
  publishedAt: z.string().regex(dateRegex),
  isPublished: z.boolean().default(true),
});

const progressMediaSchema = z.object({
  updateId: z.number().int().positive().nullable().optional(),
  category: z.enum(['paviliun_putra', 'paviliun_putri', 'disabilitas', 'reuse_tank', 'dokumentasi']),
  mediaPath: z.string().trim().min(1).max(300),
  caption: z.string().trim().min(2).max(400),
  mediaType: z.enum(['before', 'after', 'progress']),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isPublished: z.boolean().default(true),
});

const monthlyReportSchema = z.object({
  periodMonth: z.string().regex(monthRegex, 'Format bulan YYYY-MM'),
  title: z.string().trim().min(3).max(200),
  totalIncomeIdr: z.number().int().min(0),
  totalExpenseIdr: z.number().int().min(0),
  summary: z.string().max(2000).nullable().optional(),
  reportPath: z.string().max(300).nullable().optional(),
  publishedAt: z.string().regex(dateRegex).nullable().optional(),
  isPublished: z.boolean().default(false),
});

const settingUpdateSchema = z.object({
  key: z.enum([
    'campaign_target_idr',
    'campaign_period',
    'qris_merchant_name',
    'qris_nmid',
    'qris_image_path',
    'bank_transfer_info',
  ]),
  value: z.string().max(1000),
});

function sanitizeMediaUrl(url: string): boolean {
  return (
    url.startsWith('/assets/aistudio/') ||
    url.startsWith('/src/assets/') ||
    url.startsWith('/uploads/public/') ||
    url.startsWith('https://')
  );
}

export async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Pastikan semua respons API admin & autentikasi tidak pernah di-cache CDN/browser
  app.use('/api/admin', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Serve public uploaded assets locally when Supabase Storage is not active
  if (isLocalStorageAllowed()) {
    ensureLocalUploadDirs();
    app.use('/uploads/public', express.static(getPublicUploadDir(), { dotfiles: 'ignore', fallthrough: false }));
  }

  // =========================================================================
  // PUBLIC READ-ONLY API (Strict privacy: ONLY initials/Anonim, NO proof_path)
  // =========================================================================
  app.get('/api/public/overview', async (_req: Request, res: Response) => {
    try {
      const [settingsRows, pkgRows, verifiedAgg, expenseAgg, publishedDonations, rabRows, updateRows, mediaRows, reportRows] =
        await Promise.all([
          db.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings),
          db
            .select({
              id: donationPackages.id,
              slug: donationPackages.slug,
              title: donationPackages.title,
              amountIdr: donationPackages.amountIdr,
              description: donationPackages.description,
              note: donationPackages.note,
              sortOrder: donationPackages.sortOrder,
            })
            .from(donationPackages)
            .where(eq(donationPackages.isActive, true))
            .orderBy(asc(donationPackages.sortOrder)),
          db
            .select({
              total: sql<number>`coalesce(sum(${donations.amountIdr}), 0)::bigint`,
              count: sql<number>`count(*)::int`,
            })
            .from(donations)
            .where(eq(donations.status, 'verified')),
          db
            .select({
              total: sql<number>`coalesce(sum(${expenses.amountIdr}), 0)::bigint`,
            })
            .from(expenses)
            .where(and(eq(expenses.isPublished, true), eq(expenses.status, 'paid'))),
          // Public donations strictly expose ONLY non-sensitive columns
          db
            .select({
              id: donations.id,
              donorInitials: donations.donorInitials,
              channel: donations.channel,
              amountIdr: donations.amountIdr,
              donatedAt: donations.donatedAt,
              packageTitle: donationPackages.title,
            })
            .from(donations)
            .leftJoin(donationPackages, eq(donations.packageId, donationPackages.id))
            .where(and(eq(donations.status, 'verified'), eq(donations.isPublished, true)))
            .orderBy(desc(donations.donatedAt), desc(donations.id))
            .limit(40),
          // Expenses aggregated per RAB division
          db
            .select({
              rabDivision: expenses.rabDivision,
              totalSpentIdr: sql<number>`coalesce(sum(${expenses.amountIdr}), 0)::bigint`,
              itemCount: sql<number>`count(*)::int`,
            })
            .from(expenses)
            .where(and(eq(expenses.isPublished, true), eq(expenses.status, 'paid')))
            .groupBy(expenses.rabDivision),
          db
            .select({
              id: progressUpdates.id,
              title: progressUpdates.title,
              phaseLabel: progressUpdates.phaseLabel,
              category: progressUpdates.category,
              completionPct: progressUpdates.completionPct,
              summary: progressUpdates.summary,
              publishedAt: progressUpdates.publishedAt,
            })
            .from(progressUpdates)
            .where(eq(progressUpdates.isPublished, true))
            .orderBy(desc(progressUpdates.publishedAt), desc(progressUpdates.id)),
          db
            .select({
              id: progressMedia.id,
              updateId: progressMedia.updateId,
              category: progressMedia.category,
              mediaPath: progressMedia.mediaPath,
              caption: progressMedia.caption,
              mediaType: progressMedia.mediaType,
              sortOrder: progressMedia.sortOrder,
            })
            .from(progressMedia)
            .where(eq(progressMedia.isPublished, true))
            .orderBy(asc(progressMedia.sortOrder), desc(progressMedia.id)),
          db
            .select({
              id: monthlyReports.id,
              periodMonth: monthlyReports.periodMonth,
              title: monthlyReports.title,
              totalIncomeIdr: monthlyReports.totalIncomeIdr,
              totalExpenseIdr: monthlyReports.totalExpenseIdr,
              summary: monthlyReports.summary,
              reportPath: monthlyReports.reportPath,
              publishedAt: monthlyReports.publishedAt,
            })
            .from(monthlyReports)
            .where(eq(monthlyReports.isPublished, true))
            .orderBy(desc(monthlyReports.periodMonth)),
        ]);

      const settingsMap: Record<string, string> = {};
      for (const row of settingsRows) {
        settingsMap[row.key] = row.value;
      }

      const targetBudgetIdr = Number(settingsMap['campaign_target_idr'] || '1688862627');
      const totalVerifiedIncomeIdr = Number(verifiedAgg[0]?.total ?? 0);
      const totalVerifiedCount = Number(verifiedAgg[0]?.count ?? 0);
      const totalPublishedExpenseIdr = Number(expenseAgg[0]?.total ?? 0);
      const remainingNeedIdr = Math.max(0, targetBudgetIdr - totalVerifiedIncomeIdr);
      const latestCompletionPct = updateRows.length > 0 ? Math.max(...updateRows.map((u) => u.completionPct)) : 0;

      // Combine all RAB divisions with actual spent amounts
      const spentByDiv = new Map<string, { total: number; count: number }>();
      for (const row of rabRows) {
        spentByDiv.set(row.rabDivision, {
          total: Number(row.totalSpentIdr),
          count: Number(row.itemCount),
        });
      }
      const rabBreakdown: Array<{
        rabDivision: string;
        totalSpentIdr: number;
        itemCount: number;
      }> = RAB_DIVISIONS.map((division) => ({
        rabDivision: division,
        totalSpentIdr: spentByDiv.get(division)?.total ?? 0,
        itemCount: spentByDiv.get(division)?.count ?? 0,
      }));
      // Include any custom division strings not in default list
      for (const row of rabRows) {
        if (!RAB_DIVISIONS.includes(row.rabDivision as (typeof RAB_DIVISIONS)[number])) {
          rabBreakdown.push({
            rabDivision: row.rabDivision,
            totalSpentIdr: Number(row.totalSpentIdr),
            itemCount: Number(row.itemCount),
          });
        }
      }

      res.json({
        summary: {
          targetBudgetIdr,
          totalVerifiedIncomeIdr,
          totalVerifiedCount,
          totalPublishedExpenseIdr,
          cashBalanceIdr: totalVerifiedIncomeIdr - totalPublishedExpenseIdr,
          remainingNeedIdr,
          fundingPct: targetBudgetIdr > 0 ? Math.min(100, (totalVerifiedIncomeIdr / targetBudgetIdr) * 100) : 0,
          latestCompletionPct,
          campaignPeriod: settingsMap['campaign_period'] || 'Februari 2027 – Februari 2028',
        },
        settings: {
          qrisMerchantName: settingsMap['qris_merchant_name'] || 'Yayasan Amaliah Warga JGC',
          qrisNmid: settingsMap['qris_nmid'] || '',
          qrisImagePath: settingsMap['qris_image_path'] || '',
          bankTransferInfo:
            settingsMap['bank_transfer_info'] ||
            'Konfirmasi rekening resmi melalui Bapak Zuhdi Mamduhi (0813-9507-9506)',
        },
        packages: pkgRows,
        donations: publishedDonations.map((d) => ({
          ...d,
          amountIdr: Number(d.amountIdr),
        })),
        rabBreakdown,
        progressUpdates: updateRows,
        media: mediaRows,
        monthlyReports: reportRows.map((r) => ({
          ...r,
          totalIncomeIdr: Number(r.totalIncomeIdr),
          totalExpenseIdr: Number(r.totalExpenseIdr),
        })),
      });
    } catch (error) {
      console.error('Failed to load public overview:', error);
      res.status(500).json({ error: 'Gagal memuat data transparansi publik.' });
    }
  });

  // =========================================================================
  // ADMIN AUTH (Static Env Credentials / First-Run Claim + DB Admin Accounts)
  // =========================================================================
  const envAdminEmail = () =>
    (process.env['ADMIN_INITIAL_EMAIL'] || 'sulhanasadi181@gmail.com').trim().toLowerCase();
  const envAdminPassword = () => process.env['ADMIN_INITIAL_PASSWORD'] || '';

  const loginSchema = z.object({
    email: z.string().trim().email('Format email tidak valid').max(160),
    password: z.string().min(1, 'Password wajib diisi').max(200),
  });

  const bootstrapSchema = z.object({
    email: z.string().trim().email('Format email tidak valid').max(160),
    displayName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
    password: z.string().min(8, 'Password minimal 8 karakter').max(200),
  });

  const createAdminSchema = z.object({
    email: z.string().trim().email('Format email tidak valid').max(160),
    displayName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
    password: z.string().min(8, 'Password minimal 8 karakter').max(200),
  });

  const resetPasswordSchema = z.object({
    newPassword: z.string().min(8, 'Password baru minimal 8 karakter').max(200),
  });

  async function countClaimedAdmins(): Promise<number> {
    const resCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(adminUsers)
      .where(sql`${adminUsers.passwordHash} IS NOT NULL AND ${adminUsers.passwordHash} <> ''`);
    return Number(resCount[0]?.count ?? 0);
  }

  app.get('/api/admin/auth/status', async (_req: Request, res: Response) => {
    try {
      const hasEnvPassword = envAdminPassword().trim().length > 0;
      const claimedCount = await countClaimedAdmins();
      res.json({
        needsBootstrap: !hasEnvPassword && claimedCount === 0,
        initialEmailHint: envAdminEmail(),
      });
    } catch (error) {
      console.error('Auth status error:', error);
      res.status(500).json({ error: 'Gagal memeriksa status akun admin.' });
    }
  });

  app.post('/api/admin/auth/bootstrap', async (req: Request, res: Response) => {
    const parsed = bootstrapSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data tidak valid.' });
      return;
    }

    try {
      if (envAdminPassword().trim().length > 0) {
        res.status(409).json({
          error: 'Akun admin awal sudah dikonfigurasi di environment server. Silakan langsung masuk.',
        });
        return;
      }

      const claimedCount = await countClaimedAdmins();
      if (claimedCount > 0) {
        res.status(409).json({
          error: 'Password admin awal sudah diatur sebelumnya. Silakan masuk dengan email dan password.',
        });
        return;
      }

      const email = parsed.data.email.toLowerCase();
      const displayName = parsed.data.displayName;
      const passwordHash = await hashPassword(parsed.data.password);

      const saved = await db
        .insert(adminUsers)
        .values({ email, displayName, passwordHash })
        .onConflictDoUpdate({
          target: adminUsers.email,
          set: { displayName, passwordHash },
        })
        .returning({
          id: adminUsers.id,
          email: adminUsers.email,
          displayName: adminUsers.displayName,
        });

      const admin = saved[0];
      const token = signSessionToken({
        adminId: admin.id,
        email: admin.email,
        displayName: admin.displayName || 'Admin Masjid JGC',
      });

      await writeAuditLog({
        actorUid: `admin:${admin.id}`,
        actorEmail: admin.email,
        tableName: 'admin_users',
        recordId: admin.id,
        action: 'SETUP',
        diff: { email: admin.email },
      });

      setSessionCookie(res, token, req);
      res.status(201).json({
        token,
        admin: {
          id: admin.id,
          email: admin.email,
          name: admin.displayName || 'Admin Masjid JGC',
          role: 'admin',
        },
      });
    } catch (error) {
      console.error('Admin bootstrap error:', error);
      res.status(500).json({ error: 'Gagal menyimpan akun admin awal.' });
    }
  });

  app.post('/api/admin/auth/login', async (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input tidak valid.' });
      return;
    }

    try {
      const email = parsed.data.email.toLowerCase();
      const password = parsed.data.password;

      // 1. Always honor configured env initial admin credentials first
      const configuredEmail = envAdminEmail();
      const configuredPass = envAdminPassword();
      if (
        configuredPass.trim().length > 0 &&
        safeStringEqual(email, configuredEmail) &&
        safeStringEqual(password, configuredPass)
      ) {
        const upserted = await db
          .insert(adminUsers)
          .values({ email: configuredEmail, displayName: 'Admin Utama Masjid JGC' })
          .onConflictDoUpdate({
            target: adminUsers.email,
            set: { email: configuredEmail },
          })
          .returning({
            id: adminUsers.id,
            email: adminUsers.email,
            displayName: adminUsers.displayName,
          });
        const admin = upserted[0];
        const token = signSessionToken({
          adminId: admin.id,
          email: admin.email,
          displayName: admin.displayName || 'Admin Utama Masjid JGC',
        });
        setSessionCookie(res, token, req);
        res.json({
          token,
          admin: {
            id: admin.id,
            email: admin.email,
            name: admin.displayName || 'Admin Utama Masjid JGC',
            role: 'admin',
          },
        });
        return;
      }

      // 2. Check database admin_users records
      const rows = await db
        .select({
          id: adminUsers.id,
          email: adminUsers.email,
          displayName: adminUsers.displayName,
          passwordHash: adminUsers.passwordHash,
        })
        .from(adminUsers)
        .where(eq(adminUsers.email, email))
        .limit(1);

      if (!rows.length || !rows[0].passwordHash) {
        res.status(401).json({ error: 'Email atau password salah.' });
        return;
      }

      const valid = await verifyPassword(password, rows[0].passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'Email atau password salah.' });
        return;
      }

      const admin = rows[0];
      const token = signSessionToken({
        adminId: admin.id,
        email: admin.email,
        displayName: admin.displayName || 'Admin Masjid JGC',
      });

      setSessionCookie(res, token, req);
      res.json({
        token,
        admin: {
          id: admin.id,
          email: admin.email,
          name: admin.displayName || 'Admin Masjid JGC',
          role: 'admin',
        },
      });
    } catch (error) {
      console.error('Admin login error:', error);
      res.status(500).json({ error: 'Gagal memproses login admin.' });
    }
  });

  app.post('/api/admin/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(res, req);
    res.json({ ok: true });
  });

  // =========================================================================
  // PROTECTED ADMIN CMS API (Single Role: admin)
  // =========================================================================
  app.get('/api/admin/me', requireAdmin, async (req: AuthRequest, res: Response) => {
    res.json({
      admin: {
        id: req.adminRecord?.id,
        email: req.adminRecord?.email,
        name: req.adminRecord?.displayName || 'Admin Masjid JGC',
        role: 'admin',
      },
    });
  });

  // --- Admin Accounts Management CRUD ---
  app.get('/api/admin/admins', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          id: adminUsers.id,
          email: adminUsers.email,
          displayName: adminUsers.displayName,
          createdAt: adminUsers.createdAt,
          hasPassword: sql<boolean>`(${adminUsers.passwordHash} IS NOT NULL AND ${adminUsers.passwordHash} <> '')`,
        })
        .from(adminUsers)
        .orderBy(asc(adminUsers.id));
      res.json({ items: rows });
    } catch (error) {
      console.error('List admins error:', error);
      res.status(500).json({ error: 'Gagal memuat daftar akun admin.' });
    }
  });

  app.post('/api/admin/admins', requireAdmin, async (req: AuthRequest, res: Response) => {
    const parsed = createAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data admin tidak valid.' });
      return;
    }
    try {
      const email = parsed.data.email.toLowerCase();
      const exists = await db
        .select({ id: adminUsers.id })
        .from(adminUsers)
        .where(eq(adminUsers.email, email))
        .limit(1);
      if (exists.length > 0) {
        res.status(409).json({ error: 'Email admin tersebut sudah terdaftar.' });
        return;
      }

      const passwordHash = await hashPassword(parsed.data.password);
      const inserted = await db
        .insert(adminUsers)
        .values({
          email,
          displayName: parsed.data.displayName,
          passwordHash,
        })
        .returning({
          id: adminUsers.id,
          email: adminUsers.email,
          displayName: adminUsers.displayName,
          createdAt: adminUsers.createdAt,
        });

      await writeAuditLog({
        actorUid: req.adminRecord!.uid,
        actorEmail: req.adminRecord!.email,
        tableName: 'admin_users',
        recordId: inserted[0].id,
        action: 'CREATE',
        diff: { email, displayName: parsed.data.displayName },
      });

      res.status(201).json({ item: inserted[0] });
    } catch (error) {
      console.error('Create admin error:', error);
      res.status(500).json({ error: 'Gagal menambahkan akun admin baru.' });
    }
  });

  app.put('/api/admin/admins/:id/password', requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID admin tidak valid.' });
      return;
    }
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Password baru tidak valid.' });
      return;
    }
    try {
      const passwordHash = await hashPassword(parsed.data.newPassword);
      const updated = await db
        .update(adminUsers)
        .set({ passwordHash })
        .where(eq(adminUsers.id, id))
        .returning({ id: adminUsers.id, email: adminUsers.email });
      if (!updated.length) {
        res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
        return;
      }
      await writeAuditLog({
        actorUid: req.adminRecord!.uid,
        actorEmail: req.adminRecord!.email,
        tableName: 'admin_users',
        recordId: id,
        action: 'UPDATE',
        diff: { field: 'password_reset', targetEmail: updated[0].email },
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Reset admin password error:', error);
      res.status(500).json({ error: 'Gagal memperbarui password admin.' });
    }
  });

  app.delete('/api/admin/admins/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID admin tidak valid.' });
      return;
    }
    if (req.adminRecord?.id === id) {
      res.status(400).json({ error: 'Anda tidak dapat menghapus akun admin yang sedang digunakan.' });
      return;
    }
    try {
      const totalRows = await db.select({ count: sql<number>`count(*)::int` }).from(adminUsers);
      if ((totalRows[0]?.count ?? 0) <= 1) {
        res.status(400).json({ error: 'Minimal harus ada 1 akun admin aktif.' });
        return;
      }
      const deleted = await db
        .delete(adminUsers)
        .where(eq(adminUsers.id, id))
        .returning({ id: adminUsers.id, email: adminUsers.email });
      if (!deleted.length) {
        res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
        return;
      }
      await writeAuditLog({
        actorUid: req.adminRecord!.uid,
        actorEmail: req.adminRecord!.email,
        tableName: 'admin_users',
        recordId: id,
        action: 'DELETE',
        diff: { email: deleted[0].email },
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete admin error:', error);
      res.status(500).json({ error: 'Gagal menghapus akun admin.' });
    }
  });

  app.get('/api/admin/dashboard', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const [settingsRows, allDonations, allExpenses, pendingCount, adminList] = await Promise.all([
        db.select().from(siteSettings),
        db.select().from(donations).orderBy(desc(donations.donatedAt), desc(donations.id)),
        db.select().from(expenses).orderBy(desc(expenses.spentAt), desc(expenses.id)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(donations)
          .where(eq(donations.status, 'pending')),
        db
          .select({
            id: adminUsers.id,
            email: adminUsers.email,
            displayName: adminUsers.displayName,
            createdAt: adminUsers.createdAt,
          })
          .from(adminUsers)
          .orderBy(asc(adminUsers.id)),
      ]);

      const settingsMap: Record<string, string> = {};
      for (const s of settingsRows) settingsMap[s.key] = s.value;

      const targetBudgetIdr = Number(settingsMap['campaign_target_idr'] || '1688862627');
      const totalVerifiedIncomeIdr = allDonations
        .filter((d) => d.status === 'verified')
        .reduce((sum, d) => sum + Number(d.amountIdr), 0);
      const totalPendingIncomeIdr = allDonations
        .filter((d) => d.status === 'pending')
        .reduce((sum, d) => sum + Number(d.amountIdr), 0);
      const totalPaidExpenseIdr = allExpenses
        .filter((e) => e.status === 'paid')
        .reduce((sum, e) => sum + Number(e.amountIdr), 0);

      // Build monthly cashflow series
      const monthlyMap = new Map<string, { month: string; income: number; expense: number }>();
      for (const d of allDonations) {
        if (d.status !== 'verified') continue;
        const m = d.donatedAt.slice(0, 7);
        const cur = monthlyMap.get(m) ?? { month: m, income: 0, expense: 0 };
        cur.income += Number(d.amountIdr);
        monthlyMap.set(m, cur);
      }
      for (const e of allExpenses) {
        if (e.status !== 'paid') continue;
        const m = e.spentAt.slice(0, 7);
        const cur = monthlyMap.get(m) ?? { month: m, income: 0, expense: 0 };
        cur.expense += Number(e.amountIdr);
        monthlyMap.set(m, cur);
      }
      const cashflowSeries = Array.from(monthlyMap.values()).sort((a, b) =>
        a.month.localeCompare(b.month),
      );

      res.json({
        kpis: {
          targetBudgetIdr,
          totalVerifiedIncomeIdr,
          totalPendingIncomeIdr,
          totalPaidExpenseIdr,
          cashBalanceIdr: totalVerifiedIncomeIdr - totalPaidExpenseIdr,
          remainingNeedIdr: Math.max(0, targetBudgetIdr - totalVerifiedIncomeIdr),
          pendingDonationCount: Number(pendingCount[0]?.count ?? 0),
          donationCount: allDonations.length,
          expenseCount: allExpenses.length,
        },
        cashflowSeries,
        settings: settingsMap,
        admins: adminList,
      });
    } catch (error) {
      console.error('Admin dashboard error:', error);
      res.status(500).json({ error: 'Gagal memuat ringkasan dashboard.' });
    }
  });

  // --- Donations CRUD ---
  app.get('/api/admin/donations', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          id: donations.id,
          packageId: donations.packageId,
          packageTitle: donationPackages.title,
          donorInitials: donations.donorInitials,
          internalDonorName: donations.internalDonorName,
          internalDonorContact: donations.internalDonorContact,
          channel: donations.channel,
          amountIdr: donations.amountIdr,
          donatedAt: donations.donatedAt,
          status: donations.status,
          isPublished: donations.isPublished,
          proofPath: donations.proofPath,
          notes: donations.notes,
          createdAt: donations.createdAt,
          updatedAt: donations.updatedAt,
        })
        .from(donations)
        .leftJoin(donationPackages, eq(donations.packageId, donationPackages.id))
        .orderBy(desc(donations.donatedAt), desc(donations.id));
      res.json({ items: rows.map((r) => ({ ...r, amountIdr: Number(r.amountIdr) })) });
    } catch (error) {
      console.error('Admin donations list error:', error);
      res.status(500).json({ error: 'Gagal memuat data pemasukan.' });
    }
  });

  app.post('/api/admin/donations', requireAdmin, async (req: AuthRequest, res: Response) => {
    const parsed = donationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data donasi tidak valid.' });
      return;
    }
    try {
      const data = parsed.data;
      const inserted = await db
        .insert(donations)
        .values({
          packageId: data.packageId ?? null,
          donorInitials: data.donorInitials,
          internalDonorName: data.internalDonorName || null,
          internalDonorContact: data.internalDonorContact || null,
          channel: data.channel,
          amountIdr: data.amountIdr,
          donatedAt: data.donatedAt,
          status: data.status,
          isPublished: data.status === 'verified' ? data.isPublished : false,
          proofPath: data.proofPath || null,
          notes: data.notes || null,
        })
        .returning();

      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'donations',
        recordId: inserted[0].id,
        action: 'CREATE',
        diff: {
          donorInitials: data.donorInitials,
          amountIdr: data.amountIdr,
          channel: data.channel,
          status: data.status,
        },
      });

      res.status(201).json({ item: inserted[0] });
    } catch (error) {
      console.error('Create donation error:', error);
      res.status(500).json({ error: 'Gagal menyimpan pemasukan donasi.' });
    }
  });

  app.put('/api/admin/donations/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID transaksi tidak valid.' });
      return;
    }
    const parsed = donationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data donasi tidak valid.' });
      return;
    }
    try {
      const data = parsed.data;
      const updated = await db
        .update(donations)
        .set({
          packageId: data.packageId ?? null,
          donorInitials: data.donorInitials,
          internalDonorName: data.internalDonorName || null,
          internalDonorContact: data.internalDonorContact || null,
          channel: data.channel,
          amountIdr: data.amountIdr,
          donatedAt: data.donatedAt,
          status: data.status,
          isPublished: data.status === 'verified' ? data.isPublished : false,
          proofPath: data.proofPath ?? null,
          notes: data.notes || null,
          updatedAt: new Date(),
        })
        .where(eq(donations.id, id))
        .returning();

      if (!updated.length) {
        res.status(404).json({ error: 'Data donasi tidak ditemukan.' });
        return;
      }

      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'donations',
        recordId: id,
        action: data.status === 'verified' ? 'VERIFY' : 'UPDATE',
        diff: {
          donorInitials: data.donorInitials,
          amountIdr: data.amountIdr,
          status: data.status,
          isPublished: updated[0].isPublished,
        },
      });

      res.json({ item: updated[0] });
    } catch (error) {
      console.error('Update donation error:', error);
      res.status(500).json({ error: 'Gagal memperbarui pemasukan.' });
    }
  });

  app.delete('/api/admin/donations/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID tidak valid.' });
      return;
    }
    try {
      const deleted = await db.delete(donations).where(eq(donations.id, id)).returning();
      if (!deleted.length) {
        res.status(404).json({ error: 'Data tidak ditemukan.' });
        return;
      }
      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'donations',
        recordId: id,
        action: 'DELETE',
        diff: { donorInitials: deleted[0].donorInitials, amountIdr: Number(deleted[0].amountIdr) },
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete donation error:', error);
      res.status(500).json({ error: 'Gagal menghapus data donasi.' });
    }
  });

  // --- Expenses CRUD ---
  app.get('/api/admin/expenses', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(expenses)
        .orderBy(desc(expenses.spentAt), desc(expenses.id));
      res.json({ items: rows.map((r) => ({ ...r, amountIdr: Number(r.amountIdr) })) });
    } catch (error) {
      console.error('Admin expenses error:', error);
      res.status(500).json({ error: 'Gagal memuat data pengeluaran.' });
    }
  });

  app.post('/api/admin/expenses', requireAdmin, async (req: AuthRequest, res: Response) => {
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data pengeluaran tidak valid.' });
      return;
    }
    try {
      const data = parsed.data;
      const inserted = await db
        .insert(expenses)
        .values({
          rabDivision: data.rabDivision,
          description: data.description,
          vendorName: data.vendorName,
          invoiceNumber: data.invoiceNumber || null,
          amountIdr: data.amountIdr,
          spentAt: data.spentAt,
          status: data.status,
          isPublished: data.isPublished,
          proofPath: data.proofPath || null,
          notes: data.notes || null,
        })
        .returning();

      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'expenses',
        recordId: inserted[0].id,
        action: 'CREATE',
        diff: { rabDivision: data.rabDivision, amountIdr: data.amountIdr, vendorName: data.vendorName },
      });

      res.status(201).json({ item: inserted[0] });
    } catch (error) {
      console.error('Create expense error:', error);
      res.status(500).json({ error: 'Gagal menyimpan pengeluaran.' });
    }
  });

  app.put('/api/admin/expenses/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID pengeluaran tidak valid.' });
      return;
    }
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data pengeluaran tidak valid.' });
      return;
    }
    try {
      const data = parsed.data;
      const updated = await db
        .update(expenses)
        .set({
          rabDivision: data.rabDivision,
          description: data.description,
          vendorName: data.vendorName,
          invoiceNumber: data.invoiceNumber || null,
          amountIdr: data.amountIdr,
          spentAt: data.spentAt,
          status: data.status,
          isPublished: data.isPublished,
          proofPath: data.proofPath ?? null,
          notes: data.notes || null,
          updatedAt: new Date(),
        })
        .where(eq(expenses.id, id))
        .returning();

      if (!updated.length) {
        res.status(404).json({ error: 'Data pengeluaran tidak ditemukan.' });
        return;
      }

      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'expenses',
        recordId: id,
        action: 'UPDATE',
        diff: { rabDivision: data.rabDivision, amountIdr: data.amountIdr, status: data.status },
      });

      res.json({ item: updated[0] });
    } catch (error) {
      console.error('Update expense error:', error);
      res.status(500).json({ error: 'Gagal memperbarui pengeluaran.' });
    }
  });

  app.delete('/api/admin/expenses/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID tidak valid.' });
      return;
    }
    try {
      const deleted = await db.delete(expenses).where(eq(expenses.id, id)).returning();
      if (!deleted.length) {
        res.status(404).json({ error: 'Data tidak ditemukan.' });
        return;
      }
      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'expenses',
        recordId: id,
        action: 'DELETE',
        diff: { description: deleted[0].description, amountIdr: Number(deleted[0].amountIdr) },
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete expense error:', error);
      res.status(500).json({ error: 'Gagal menghapus data pengeluaran.' });
    }
  });

  // --- Progress Updates & Media CRUD ---
  app.get('/api/admin/progress', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const [updates, media] = await Promise.all([
        db.select().from(progressUpdates).orderBy(desc(progressUpdates.publishedAt), desc(progressUpdates.id)),
        db.select().from(progressMedia).orderBy(asc(progressMedia.sortOrder), desc(progressMedia.id)),
      ]);
      res.json({ updates, media });
    } catch (error) {
      console.error('Admin progress list error:', error);
      res.status(500).json({ error: 'Gagal memuat data progres.' });
    }
  });

  app.post('/api/admin/progress-updates', requireAdmin, async (req: AuthRequest, res: Response) => {
    const parsed = progressUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data progres tidak valid.' });
      return;
    }
    try {
      const inserted = await db.insert(progressUpdates).values(parsed.data).returning();
      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'progress_updates',
        recordId: inserted[0].id,
        action: 'CREATE',
        diff: { title: parsed.data.title, completionPct: parsed.data.completionPct },
      });
      res.status(201).json({ item: inserted[0] });
    } catch (error) {
      console.error('Create progress update error:', error);
      res.status(500).json({ error: 'Gagal menyimpan update progres.' });
    }
  });

  app.delete('/api/admin/progress-updates/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID tidak valid.' });
      return;
    }
    try {
      const deleted = await db.delete(progressUpdates).where(eq(progressUpdates.id, id)).returning();
      if (!deleted.length) {
        res.status(404).json({ error: 'Update progres tidak ditemukan.' });
        return;
      }
      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'progress_updates',
        recordId: id,
        action: 'DELETE',
        diff: { title: deleted[0].title },
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete progress update error:', error);
      res.status(500).json({ error: 'Gagal menghapus update progres.' });
    }
  });

  app.post('/api/admin/progress-media', requireAdmin, async (req: AuthRequest, res: Response) => {
    const parsed = progressMediaSchema.safeParse(req.body);
    if (!parsed.success || !sanitizeMediaUrl(parsed.data.mediaPath)) {
      res.status(400).json({ error: 'Data media atau URL foto tidak valid.' });
      return;
    }
    try {
      const inserted = await db.insert(progressMedia).values(parsed.data).returning();
      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'progress_media',
        recordId: inserted[0].id,
        action: 'CREATE',
        diff: { category: parsed.data.category, mediaType: parsed.data.mediaType },
      });
      res.status(201).json({ item: inserted[0] });
    } catch (error) {
      console.error('Create progress media error:', error);
      res.status(500).json({ error: 'Gagal menambahkan foto galeri.' });
    }
  });

  app.delete('/api/admin/progress-media/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID tidak valid.' });
      return;
    }
    try {
      const deleted = await db.delete(progressMedia).where(eq(progressMedia.id, id)).returning();
      if (!deleted.length) {
        res.status(404).json({ error: 'Media tidak ditemukan.' });
        return;
      }
      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'progress_media',
        recordId: id,
        action: 'DELETE',
        diff: { caption: deleted[0].caption },
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete progress media error:', error);
      res.status(500).json({ error: 'Gagal menghapus foto galeri.' });
    }
  });

  // --- Monthly Reports CRUD ---
  app.get('/api/admin/monthly-reports', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(monthlyReports)
        .orderBy(desc(monthlyReports.periodMonth));
      res.json({
        items: rows.map((r) => ({
          ...r,
          totalIncomeIdr: Number(r.totalIncomeIdr),
          totalExpenseIdr: Number(r.totalExpenseIdr),
        })),
      });
    } catch (error) {
      console.error('Monthly reports list error:', error);
      res.status(500).json({ error: 'Gagal memuat arsip laporan bulanan.' });
    }
  });

  app.post('/api/admin/monthly-reports', requireAdmin, async (req: AuthRequest, res: Response) => {
    const parsed = monthlyReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Data laporan tidak valid.' });
      return;
    }
    try {
      const data = parsed.data;
      const inserted = await db
        .insert(monthlyReports)
        .values({
          periodMonth: data.periodMonth,
          title: data.title,
          totalIncomeIdr: data.totalIncomeIdr,
          totalExpenseIdr: data.totalExpenseIdr,
          summary: data.summary || null,
          reportPath: data.reportPath && sanitizeMediaUrl(data.reportPath) ? data.reportPath : null,
          publishedAt: data.publishedAt || null,
          isPublished: data.isPublished,
        })
        .onConflictDoUpdate({
          target: monthlyReports.periodMonth,
          set: {
            title: data.title,
            totalIncomeIdr: data.totalIncomeIdr,
            totalExpenseIdr: data.totalExpenseIdr,
            summary: data.summary || null,
            reportPath: data.reportPath && sanitizeMediaUrl(data.reportPath) ? data.reportPath : null,
            publishedAt: data.publishedAt || null,
            isPublished: data.isPublished,
          },
        })
        .returning();

      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'monthly_reports',
        recordId: inserted[0].id,
        action: 'PUBLISH',
        diff: { periodMonth: data.periodMonth, isPublished: data.isPublished },
      });

      res.status(201).json({ item: inserted[0] });
    } catch (error) {
      console.error('Save monthly report error:', error);
      res.status(500).json({ error: 'Gagal menyimpan laporan bulanan.' });
    }
  });

  app.delete('/api/admin/monthly-reports/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID tidak valid.' });
      return;
    }
    try {
      const deleted = await db.delete(monthlyReports).where(eq(monthlyReports.id, id)).returning();
      if (!deleted.length) {
        res.status(404).json({ error: 'Laporan tidak ditemukan.' });
        return;
      }
      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'monthly_reports',
        recordId: id,
        action: 'DELETE',
        diff: { periodMonth: deleted[0].periodMonth },
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete monthly report error:', error);
      res.status(500).json({ error: 'Gagal menghapus laporan.' });
    }
  });

  // --- Site Settings (e.g., official QRIS image upload, merchant name, NMID) ---
  app.put('/api/admin/settings', requireAdmin, async (req: AuthRequest, res: Response) => {
    const parsed = settingUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Pengaturan tidak valid.' });
      return;
    }
    try {
      const { key, value } = parsed.data;
      if (key === 'qris_image_path' && value && !sanitizeMediaUrl(value)) {
        res.status(400).json({ error: 'Path gambar QRIS tidak valid.' });
        return;
      }
      await db
        .insert(siteSettings)
        .values({ key, value, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { value, updatedAt: new Date() },
        });
      await writeAuditLog({
        actorUid: req.adminRecord!.uid || '',
        actorEmail: req.adminRecord!.email,
        tableName: 'site_settings',
        recordId: key,
        action: 'UPDATE',
        diff: { key, value },
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Update setting error:', error);
      res.status(500).json({ error: 'Gagal memperbarui pengaturan.' });
    }
  });

  // --- Secure File Uploads (Supabase Storage in production, local disk fallback in dev) ---
  app.post(
    '/api/admin/upload/private-proof',
    requireAdmin,
    (req: AuthRequest, res: Response, next: NextFunction) => {
      uploadPrivateProof.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Upload gagal.' });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'File bukti wajib dipilih.' });
        return;
      }
      try {
        const ext = ALLOWED_PROOF_MIMES[req.file.mimetype] || '';
        const { proofPath } = await savePrivateFile({
          buffer: req.file.buffer,
          mimeType: req.file.mimetype,
          ext,
        });
        await writeAuditLog({
          actorUid: req.adminRecord!.uid || '',
          actorEmail: req.adminRecord!.email,
          tableName: 'private_proofs',
          recordId: proofPath,
          action: 'UPLOAD',
        });
        res.json({ proofPath });
      } catch (err) {
        const status = err instanceof StorageNotConfiguredError ? 503 : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Gagal menyimpan file bukti privat.',
        });
      }
    },
  );

  app.get('/api/admin/files/private/:filename', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const fileName = req.params['filename'] || '';
      const file = await readPrivateFile(fileName);
      if (!file) {
        res.status(404).json({ error: 'Bukti file tidak ditemukan.' });
        return;
      }
      res.setHeader('Content-Type', file.contentType);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(file.data);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal memuat bukti file privat.',
      });
    }
  });

  app.post(
    '/api/admin/upload/public-image',
    requireAdmin,
    (req: AuthRequest, res: Response, next: NextFunction) => {
      uploadPublicImage.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Upload gagal.' });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'File gambar wajib dipilih.' });
        return;
      }
      try {
        const ext = ALLOWED_IMAGE_MIMES[req.file.mimetype] || '';
        const { fileName, publicUrl } = await savePublicFile({
          buffer: req.file.buffer,
          mimeType: req.file.mimetype,
          ext,
        });
        await writeAuditLog({
          actorUid: req.adminRecord!.uid || '',
          actorEmail: req.adminRecord!.email,
          tableName: 'public_assets',
          recordId: fileName,
          action: 'UPLOAD',
        });
        res.json({ mediaPath: publicUrl });
      } catch (err) {
        const status = err instanceof StorageNotConfiguredError ? 503 : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Gagal mengunggah gambar publik.',
        });
      }
    },
  );

  app.post(
    '/api/admin/upload/public-report',
    requireAdmin,
    (req: AuthRequest, res: Response, next: NextFunction) => {
      uploadPublicReport.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Upload gagal.' });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'File laporan PDF/gambar wajib dipilih.' });
        return;
      }
      try {
        const ext = ALLOWED_PROOF_MIMES[req.file.mimetype] || '';
        const { fileName, publicUrl } = await savePublicFile({
          buffer: req.file.buffer,
          mimeType: req.file.mimetype,
          ext,
        });
        await writeAuditLog({
          actorUid: req.adminRecord!.uid || '',
          actorEmail: req.adminRecord!.email,
          tableName: 'public_reports',
          recordId: fileName,
          action: 'UPLOAD',
        });
        res.json({ reportPath: publicUrl });
      } catch (err) {
        const status = err instanceof StorageNotConfiguredError ? 503 : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Gagal mengunggah file laporan.',
        });
      }
    },
  );

  // --- Audit Logs ---
  app.get('/api/admin/audit-logs', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
        .limit(150);
      res.json({ items: rows });
    } catch (error) {
      console.error('Audit logs error:', error);
      res.status(500).json({ error: 'Gagal memuat audit log.' });
    }
  });

  // --- CSV Export (Donations & Expenses) ---
  app.get('/api/admin/export/:type', requireAdmin, async (req: AuthRequest, res: Response) => {
    const type = req.params['type'];
    try {
      if (type === 'donations') {
        const rows = await db
          .select({
            id: donations.id,
            donatedAt: donations.donatedAt,
            donorInitials: donations.donorInitials,
            internalDonorName: donations.internalDonorName,
            internalDonorContact: donations.internalDonorContact,
            channel: donations.channel,
            packageTitle: donationPackages.title,
            amountIdr: donations.amountIdr,
            status: donations.status,
            isPublished: donations.isPublished,
            notes: donations.notes,
          })
          .from(donations)
          .leftJoin(donationPackages, eq(donations.packageId, donationPackages.id))
          .orderBy(desc(donations.donatedAt));

        const header = [
          'ID',
          'Tanggal',
          'Inisial Publik',
          'Nama Internal (Privat)',
          'Kontak Internal (Privat)',
          'Kanal',
          'Paket',
          'Nominal (IDR)',
          'Status',
          'Dipublikasikan',
          'Catatan',
        ]
          .map(csvSafeCell)
          .join(',');

        const lines = rows.map((r) =>
          [
            r.id,
            r.donatedAt,
            r.donorInitials,
            r.internalDonorName || '',
            r.internalDonorContact || '',
            r.channel,
            r.packageTitle || '',
            r.amountIdr,
            r.status,
            r.isPublished ? 'Ya' : 'Tidak',
            r.notes || '',
          ]
            .map(csvSafeCell)
            .join(','),
        );

        await writeAuditLog({
          actorUid: req.adminRecord!.uid || '',
          actorEmail: req.adminRecord!.email,
          tableName: 'donations',
          recordId: 'CSV',
          action: 'EXPORT',
        });

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="masjid-jgc-pemasukan.csv"');
        res.send('\uFEFF' + [header, ...lines].join('\r\n'));
        return;
      }

      if (type === 'expenses') {
        const rows = await db.select().from(expenses).orderBy(desc(expenses.spentAt));
        const header = [
          'ID',
          'Tanggal',
          'Divisi RAB',
          'Uraian',
          'Vendor',
          'Nomor Kuitansi',
          'Nominal (IDR)',
          'Status',
          'Dipublikasikan',
          'Catatan',
        ]
          .map(csvSafeCell)
          .join(',');
        const lines = rows.map((r) =>
          [
            r.id,
            r.spentAt,
            r.rabDivision,
            r.description,
            r.vendorName,
            r.invoiceNumber || '',
            r.amountIdr,
            r.status,
            r.isPublished ? 'Ya' : 'Tidak',
            r.notes || '',
          ]
            .map(csvSafeCell)
            .join(','),
        );

        await writeAuditLog({
          actorUid: req.adminRecord!.uid || '',
          actorEmail: req.adminRecord!.email,
          tableName: 'expenses',
          recordId: 'CSV',
          action: 'EXPORT',
        });

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="masjid-jgc-pengeluaran.csv"');
        res.send('\uFEFF' + [header, ...lines].join('\r\n'));
        return;
      }

      res.status(400).json({ error: 'Jenis ekspor tidak dikenal.' });
    } catch (error) {
      console.error('Export CSV error:', error);
      res.status(500).json({ error: 'Gagal mengekspor data CSV.' });
    }
  });

  // Frontend middleware / static production build (skip when hosted as Vercel API function)
  if (!isVercel) {
    if (!isProd) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response, next: NextFunction) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

if (!isVercel) {
  createApp()
    .then((app) => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`Masjid JGC server running on http://0.0.0.0:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Fatal server startup error:', err);
      process.exit(1);
    });
}
