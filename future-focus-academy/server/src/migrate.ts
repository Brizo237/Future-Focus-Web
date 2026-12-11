import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../database');
const FILES = ['schema.sql', 'seed.sql', '002_engagement.sql', '003_seed_questions.sql'];

await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())');
const done = new Set((await pool.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));

// Database created by hand earlier: mark the base files as applied instead of re-running them.
const hasUsers = (await pool.query("SELECT to_regclass('public.users') AS t")).rows[0].t;
if (hasUsers && !done.has('schema.sql')) {
  for (const n of ['schema.sql', 'seed.sql']) await pool.query('INSERT INTO schema_migrations(name) VALUES($1) ON CONFLICT DO NOTHING', [n]);
  done.add('schema.sql'); done.add('seed.sql');
}

for (const name of FILES) {
  if (done.has(name)) continue;
  const sql = fs.readFileSync(path.join(dir, name), 'utf8');
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query(sql);
    await c.query('INSERT INTO schema_migrations(name) VALUES($1)', [name]);
    await c.query('COMMIT');
    console.log('Applied', name);
  } catch (e) {
    await c.query('ROLLBACK');
    console.error('Migration failed:', name, e);
    process.exit(1);
  } finally { c.release(); }
}
console.log('Database is up to date');
await pool.end();
