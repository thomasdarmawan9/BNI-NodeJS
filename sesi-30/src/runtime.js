import { loadConfig } from './config.js';
import { createOracleDatabase } from './db/oracle.js';
import { createDemoDatabase } from './db/demo.js';

export async function createRuntime({ demo = false, env = process.env } = {}) {
  const config = loadConfig(env, { demo });
  const db = demo ? createDemoDatabase() : createOracleDatabase(config);
  await db.initPool();
  return { config, db };
}
