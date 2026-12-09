import { Pool } from "pg";

const globalForPg = globalThis;

function buildConnectionString() {
  const raw =
    process.env.CC_PEMINJAMAN_BUKU_POSTGRES_URL || process.env.DATABASE_URL;
  if (!raw) {
    throw new Error(
      "Variabel database tidak ditemukan. Cek .env.local atau Environment Variables di Vercel.",
    );
  }
  const url = new URL(raw);
  url.searchParams.delete("sslmode");
  url.searchParams.delete("supa");
  return url.toString();
}

const pool =
  globalForPg.pgPool ||
  new Pool({
    connectionString: buildConnectionString(),
    max: 1,
    ssl: { rejectUnauthorized: false },
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg.pgPool = pool;
}

export default pool;
