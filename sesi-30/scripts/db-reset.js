import oracledb from 'oracledb';
import { loadConfig } from '../src/config.js';
import { SQL } from '../src/db/sql.js';
import { confirmLab, runSqlFile } from './sql-files.js';

try {
  const config = loadConfig();
  confirmLab(config); // Sebelum membuka koneksi atau DROP.
  const { user, password, connectString } = config.db;
  const connection = await oracledb.getConnection({ user, password, connectString });
  try {
    for (const name of ['00-drop.sql', '01-schema.sql', '02-seed.sql']) console.log(name, await runSqlFile(connection, name), 'statement');
    await connection.commit();
    console.table((await connection.execute(SQL.counts, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT })).rows);
  } catch (error) { await connection.rollback().catch(() => {}); throw error; }
  finally { await connection.close(); }
} catch (error) { console.error('RESET_FAILED', error.code ?? error.message); process.exitCode = 1; }
