import postgres from 'postgres';

if (!process.env.DATABASE_URL && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch {
    /* abaikan bila file .env tidak tersedia */
  }
}

const isProduction = process.env.NODE_ENV === 'production';
if (isProduction && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL wajib dikonfigurasi pada mode produksi.');
}

const dbUrl =
  process.env.DATABASE_URL ||
  'postgres://postgres:password@127.0.0.1:5433/sales_os';

const dbPoolMax = Math.max(10, Number(process.env.DB_POOL_MAX || 40));
const usePgBouncer = String(process.env.DB_PGBOUNCER || 'false').toLowerCase() === 'true';

export const sql = postgres(dbUrl, {
  max: dbPoolMax,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: !usePgBouncer,
});
