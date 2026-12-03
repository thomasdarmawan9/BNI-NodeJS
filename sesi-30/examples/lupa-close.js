import { createRuntime } from '../src/runtime.js';
import { SQL } from '../src/db/sql.js';

try {
  const { db } = await createRuntime({ env: { ...process.env, DB_POOL_MIN: '1', DB_POOL_MAX: '2', DB_QUEUE_TIMEOUT: '1000' } });
  const held = [];
  try {
    held.push(await db.getConnection(), await db.getConnection());
    try { await db.query(SQL.health); }
    catch (error) { console.log('Pool penuh (diharapkan):', error.code); }
  } finally { for (const connection of held) await connection.close(); }
  try { await db.query(SQL.health); console.log('Query pulih setelah koneksi dikembalikan'); }
  finally { await db.closePool(); }
} catch (error) { console.error('DEMO_FAILED', error.code ?? error.message); process.exitCode = 1; }
