import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

// Neon merekomendasikan koneksi direct/unpooled untuk migrasi skema (drizzle-kit push)
const rawDatabaseUrl = (
  process.env['DATABASE_URL_UNPOOLED'] ||
  process.env['DIRECT_URL'] ||
  process.env['POSTGRES_URL_NON_POOLING'] ||
  process.env['DATABASE_URL'] ||
  process.env['POSTGRES_URL'] ||
  ''
).trim();

function buildDbCredentials() {
  if (rawDatabaseUrl) {
    let url = rawDatabaseUrl;
    let ssl: boolean | { rejectUnauthorized: boolean } = false;

    try {
      const parsed = new URL(rawDatabaseUrl);
      const hostname = parsed.hostname.toLowerCase();
      const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
      const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
      const disableSsl =
        process.env['DB_SSL'] === 'false' || sslMode === 'disable' || (isLocalHost && sslMode !== 'require');

      if (!disableSsl) {
        ssl = { rejectUnauthorized: process.env['DB_SSL_REJECT_UNAUTHORIZED'] !== 'false' };
      }

      if (parsed.searchParams.has('sslmode')) {
        parsed.searchParams.delete('sslmode');
      }
      if (parsed.searchParams.has('channel_binding')) {
        parsed.searchParams.delete('channel_binding');
      }
      url = parsed.toString();
    } catch {
      if (process.env['DB_SSL'] !== 'false') {
        ssl = { rejectUnauthorized: process.env['DB_SSL_REJECT_UNAUTHORIZED'] !== 'false' };
      }
    }

    return { url, ssl };
  }

  const sqlHost = process.env['SQL_HOST'];
  const sqlDbName = process.env['SQL_DB_NAME'];
  const user = process.env['SQL_ADMIN_USER'];
  const password = process.env['SQL_ADMIN_PASSWORD'];

  if (!sqlHost) {
    throw new Error('DATABASE_URL_UNPOOLED, DATABASE_URL, or SQL_HOST must be set in environment variables.');
  }
  if (!sqlDbName) throw new Error('SQL_DB_NAME must be set in environment variables.');
  if (!user) throw new Error('SQL_ADMIN_USER must be set in environment variables.');
  if (!password) throw new Error('SQL_ADMIN_PASSWORD must be set in environment variables.');

  return {
    host: sqlHost,
    user,
    password,
    database: sqlDbName,
    ssl: false as const,
  };
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: buildDbCredentials(),
  verbose: true,
});
