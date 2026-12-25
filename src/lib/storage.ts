import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'storage');
const PUBLIC_UPLOAD_DIR = path.resolve(UPLOAD_ROOT, 'public-assets');
const PRIVATE_UPLOAD_DIR = path.resolve(UPLOAD_ROOT, 'private-proofs');

const EXT_TO_CONTENT_TYPE: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};

function getSupabaseConfig() {
  const rawUrl = (process.env['SUPABASE_URL'] || process.env['NEXT_PUBLIC_SUPABASE_URL'] || '').trim();
  const serviceRoleKey = (process.env['SUPABASE_SERVICE_ROLE_KEY'] || '').trim();
  const publicBucket = (process.env['SUPABASE_PUBLIC_BUCKET'] || 'public-assets').trim();
  const privateBucket = (process.env['SUPABASE_PRIVATE_BUCKET'] || 'private-proofs').trim();

  if (!rawUrl || !serviceRoleKey) {
    return null;
  }

  return {
    baseUrl: rawUrl.replace(/\/+$/, ''),
    serviceRoleKey,
    publicBucket,
    privateBucket,
  };
}

export function isSupabaseStorageEnabled(): boolean {
  return getSupabaseConfig() !== null;
}

export function isVercelRuntime(): boolean {
  return process.env['VERCEL'] === '1';
}

export function isLocalStorageAllowed(): boolean {
  return !isSupabaseStorageEnabled() && !isVercelRuntime();
}

export function getPublicUploadDir(): string {
  return PUBLIC_UPLOAD_DIR;
}

export function ensureLocalUploadDirs(): void {
  if (!isLocalStorageAllowed()) return;
  fs.mkdirSync(PUBLIC_UPLOAD_DIR, { recursive: true });
  fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
}

export function resolveConfinedFile(baseDir: string, fileName: string): string | null {
  if (!fileName || fileName.includes('\0') || fileName.includes('/') || fileName.includes('\\')) {
    return null;
  }
  const safeBase = path.basename(fileName);
  const resolved = path.resolve(baseDir, safeBase);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function getSafeContentType(fileName: string, fallback = 'application/octet-stream'): string {
  const ext = path.extname(fileName).toLowerCase();
  return EXT_TO_CONTENT_TYPE[ext] || fallback;
}

function buildSafeFileName(ext: string): string {
  const safeExt = Object.prototype.hasOwnProperty.call(EXT_TO_CONTENT_TYPE, ext.toLowerCase())
    ? ext.toLowerCase()
    : '';
  return `${crypto.randomUUID()}${safeExt}`;
}

async function uploadToSupabaseBucket(params: {
  bucket: string;
  fileName: string;
  buffer: Buffer;
  contentType: string;
}): Promise<void> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('Supabase Storage belum dikonfigurasi.');
  }

  const endpoint = `${cfg.baseUrl}/storage/v1/object/${encodeURIComponent(params.bucket)}/${encodeURIComponent(params.fileName)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.serviceRoleKey}`,
      apikey: cfg.serviceRoleKey,
      'Content-Type': params.contentType,
      'x-upsert': 'false',
    },
    body: new Uint8Array(params.buffer),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('Supabase upload failed:', response.status, errText);
    throw new Error('Gagal mengunggah file ke Supabase Storage.');
  }
}

export async function savePublicFile(params: {
  buffer: Buffer;
  mimeType: string;
  ext: string;
}): Promise<{ fileName: string; publicUrl: string }> {
  const fileName = buildSafeFileName(params.ext);
  const cfg = getSupabaseConfig();

  if (cfg) {
    await uploadToSupabaseBucket({
      bucket: cfg.publicBucket,
      fileName,
      buffer: params.buffer,
      contentType: params.mimeType,
    });
    const publicUrl = `${cfg.baseUrl}/storage/v1/object/public/${encodeURIComponent(cfg.publicBucket)}/${encodeURIComponent(fileName)}`;
    return { fileName, publicUrl };
  }

  if (!isLocalStorageAllowed()) {
    throw new StorageNotConfiguredError(
      'Penyimpanan file belum dikonfigurasi di Vercel. Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di Environment Variables.',
    );
  }

  ensureLocalUploadDirs();
  const target = resolveConfinedFile(PUBLIC_UPLOAD_DIR, fileName);
  if (!target) {
    throw new Error('Nama file tidak valid.');
  }
  await fs.promises.writeFile(target, params.buffer);
  return { fileName, publicUrl: `/uploads/public/${fileName}` };
}

export async function savePrivateFile(params: {
  buffer: Buffer;
  mimeType: string;
  ext: string;
}): Promise<{ proofPath: string }> {
  const fileName = buildSafeFileName(params.ext);
  const cfg = getSupabaseConfig();

  if (cfg) {
    await uploadToSupabaseBucket({
      bucket: cfg.privateBucket,
      fileName,
      buffer: params.buffer,
      contentType: params.mimeType,
    });
    return { proofPath: fileName };
  }

  if (!isLocalStorageAllowed()) {
    throw new StorageNotConfiguredError(
      'Penyimpanan bukti privat belum dikonfigurasi di Vercel. Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di Environment Variables.',
    );
  }

  ensureLocalUploadDirs();
  const target = resolveConfinedFile(PRIVATE_UPLOAD_DIR, fileName);
  if (!target) {
    throw new Error('Nama file tidak valid.');
  }
  await fs.promises.writeFile(target, params.buffer);
  return { proofPath: fileName };
}

export async function readPrivateFile(
  fileName: string,
): Promise<{ data: Buffer; contentType: string } | null> {
  if (!fileName || fileName.includes('\0') || fileName.includes('/') || fileName.includes('\\')) {
    return null;
  }
  const safeName = path.basename(fileName);
  const cfg = getSupabaseConfig();

  if (cfg) {
    const endpoint = `${cfg.baseUrl}/storage/v1/object/authenticated/${encodeURIComponent(cfg.privateBucket)}/${encodeURIComponent(safeName)}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        apikey: cfg.serviceRoleKey,
      },
    });
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('Supabase private read failed:', response.status, errText);
      throw new Error('Gagal membaca file bukti privat dari Supabase Storage.');
    }
    const arrayBuffer = await response.arrayBuffer();
    return {
      data: Buffer.from(arrayBuffer),
      contentType: getSafeContentType(safeName),
    };
  }

  if (!isLocalStorageAllowed()) {
    return null;
  }

  const resolved = resolveConfinedFile(PRIVATE_UPLOAD_DIR, safeName);
  if (!resolved || !fs.existsSync(resolved)) {
    return null;
  }
  const data = await fs.promises.readFile(resolved);
  return {
    data,
    contentType: getSafeContentType(safeName),
  };
}

export class StorageNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageNotConfiguredError';
  }
}
