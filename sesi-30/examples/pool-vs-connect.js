import oracledb from 'oracledb';
import { createRuntime } from '../src/runtime.js';
import { SQL } from '../src/db/sql.js';

try {
  const { db, config } = await createRuntime();
  try {
    let start = performance.now();
    for (let i = 0; i < 10; i++) {
      const connection = await oracledb.getConnection({ user: config.db.user, password: config.db.password, connectString: config.db.connectString });
      try { await connection.execute(SQL.health); } finally { await connection.close(); }
    }
    console.log('Standalone rata-rata ms:', (performance.now() - start) / 10);
    start = performance.now();
    for (let i = 0; i < 10; i++) await db.query(SQL.health);
    console.log('Pool rata-rata ms:', (performance.now() - start) / 10);
  } finally { await db.closePool(); }
} catch (error) { console.error('DEMO_FAILED', error.code ?? error.message); process.exitCode = 1; }
