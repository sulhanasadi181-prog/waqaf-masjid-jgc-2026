import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function buildPoolConfig(): PoolConfig {
  const isVercel = process.env['VERCEL'] === '1';
  const maxConnections = Number(process.env['DB_POOL_MAX'] || (isVercel ? 3 : 10));
  // Neon (dan integrasi Vercel-Neon) menyediakan DATABASE_URL (pooled) / POSTGRES_URL
  const rawDatabaseUrl = (
    process.env['DATABASE_URL'] ||
    process.env['POSTGRES_URL'] ||
    ''
  ).trim();

  if (rawDatabaseUrl) {
    let connectionString = rawDatabaseUrl;
    let sslConfig: PoolConfig['ssl'] = false;

    try {
      const parsed = new URL(rawDatabaseUrl);
      const hostname = parsed.hostname.toLowerCase();
      const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
      const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
      const disableSsl =
        process.env['DB_SSL'] === 'false' || sslMode === 'disable' || (isLocalHost && sslMode !== 'require');

      if (!disableSsl) {
        const rejectUnauthorized = process.env['DB_SSL_REJECT_UNAUTHORIZED'] !== 'false';
        sslConfig = { rejectUnauthorized };
      }

      // Hapus sslmode agar tidak menimpa opsi ssl eksplisit pada pg-connection-string
      if (parsed.searchParams.has('sslmode')) {
        parsed.searchParams.delete('sslmode');
      }
      // Neon menyertakan channel_binding=require yang kadang tidak didukung driver pg tertentu
      if (parsed.searchParams.has('channel_binding')) {
        parsed.searchParams.delete('channel_binding');
      }
      connectionString = parsed.toString();
    } catch {
      if (process.env['DB_SSL'] !== 'false') {
        sslConfig = {
          rejectUnauthorized: process.env['DB_SSL_REJECT_UNAUTHORIZED'] !== 'false',
        };
      }
    }

    return {
      connectionString,
      ssl: sslConfig,
      max: maxConnections,
      idleTimeoutMillis: isVercel ? 10000 : 30000,
      // 20s agar aman saat Neon scale-to-zero bangun dari kondisi idle
      connectionTimeoutMillis: 20000,
    };
  }

  // Fallback kompatibilitas untuk lingkungan Cloud SQL (AI Studio)
  return {
    host: process.env['SQL_HOST'],
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
    ssl:
      process.env['DB_SSL'] === 'true'
        ? { rejectUnauthorized: process.env['DB_SSL_REJECT_UNAUTHORIZED'] !== 'false' }
        : false,
    max: maxConnections,
    connectionTimeoutMillis: 15000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
