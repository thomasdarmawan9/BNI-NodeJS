import { createRuntime } from '../src/runtime.js';
import { runCrud } from './crud-steps.js';

try {
  const { db } = await createRuntime();
  try { console.table(await runCrud(db)); }
  finally { await db.closePool(); }
} catch (error) { console.error('CRUD_FAILED', error.code ?? error.message); process.exitCode = 1; }
