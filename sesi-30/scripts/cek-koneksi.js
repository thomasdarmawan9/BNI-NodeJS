import oracledb from 'oracledb';
import { loadConfig } from '../src/config.js';

try {
  const { db } = loadConfig();
  const connection = await oracledb.getConnection({ user: db.user, password: db.password, connectString: db.connectString });
  try {
    console.log('Mode driver:', oracledb.thin ? 'Thin' : 'Thick', '| versi:', oracledb.versionString);
    const result = await connection.execute(`SELECT USER AS login_sebagai,
      SYS_CONTEXT('USERENV', 'CON_NAME') AS database_name,
      (SELECT COUNT(*) FROM customers) AS jumlah_nasabah FROM dual`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    console.table(result.rows);
  } finally { await connection.close(); }
} catch (error) { console.error('CONNECTION_FAILED', error.code ?? error.message); process.exitCode = 1; }
