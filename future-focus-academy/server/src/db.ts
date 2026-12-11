import pg from 'pg';
const { Pool } = pg;
// Render's internal database URL needs no TLS. Set DATABASE_SSL=true only for external connections.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
});
