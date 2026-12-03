export function loadConfig(env = process.env, { demo = false } = {}) {
  function integer(name, fallback, min, max) {
    const value = Number(env[name] ?? fallback);
    if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`${name} tidak valid`);
    return value;
  }
  const config = { host: env.HOST ?? '127.0.0.1', port: integer('PORT', 3030, 0, 65535), demo };
  if (demo) return config;
  for (const key of ['DB_USER', 'DB_PASSWORD', 'DB_CONNECT_STRING']) {
    if (!env[key]?.trim() || env[key].startsWith('ISI_')) throw new Error(`${key} belum diisi; gunakan .env atau npm run start:demo`);
  }
  const poolMin = integer('DB_POOL_MIN', 1, 0, 20), poolMax = integer('DB_POOL_MAX', 5, 1, 20);
  if (poolMin > poolMax) throw new Error('DB_POOL_MIN melebihi DB_POOL_MAX');
  config.db = {
    user: env.DB_USER, password: env.DB_PASSWORD, connectString: env.DB_CONNECT_STRING,
    poolMin, poolMax, queueTimeout: integer('DB_QUEUE_TIMEOUT', 3000, 1, 60000),
    callTimeout: integer('DB_CALL_TIMEOUT', 5000, 1, 60000),
  };
  return config;
}
