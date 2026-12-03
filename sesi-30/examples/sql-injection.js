import { createRuntime } from '../src/runtime.js';

// Peraga SELECT khusus schema lab. Query rentan tidak pernah dipakai HTTP server.
try {
  if (!['ALP_DEV', 'BNI_LAB'].includes(process.env.DB_USER?.toUpperCase())) throw new Error('Peraga hanya untuk schema lab');
  const { db } = await createRuntime();
  const payload = "' OR '1'='1";
  try {
    const unsafe = await db.query(`SELECT cif_no, full_name FROM customers WHERE cif_no = '${payload}'`);
    const safe = await db.query('SELECT cif_no, full_name FROM customers WHERE cif_no = :cif', { cif: payload });
    console.log('String disambung (sengaja salah):', unsafe.rows.length, 'baris');
    console.log('Bind variable:', safe.rows.length, 'baris');
  } finally { await db.closePool(); }
} catch (error) { console.error('DEMO_FAILED', error.code ?? error.message); process.exitCode = 1; }
