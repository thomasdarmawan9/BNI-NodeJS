import oracledb from 'oracledb';
import { loadConfig } from '../src/config.js';
import { confirmLab, runSqlFile } from './sql-files.js';

try {
  const config = loadConfig(); confirmLab(config);
  const { user, password, connectString } = config.db;
  const connection = await oracledb.getConnection({ user, password, connectString });
  try { console.log('03-alp.sql:', await runSqlFile(connection, '03-alp.sql'), 'statement'); await connection.commit(); }
  catch (error) { await connection.rollback().catch(() => {}); throw error; }
  finally { await connection.close(); }
} catch (error) { console.error('ALP_SETUP_FAILED', error.code ?? error.message); process.exitCode = 1; }
