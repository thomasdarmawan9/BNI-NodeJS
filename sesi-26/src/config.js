import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const FIXTURES = path.join(ROOT, 'fixtures');

export function loadConfig(env = process.env) {
  const port = Number(env.PORT ?? 3000);
  const maxBodyBytes = Number(env.MAX_BODY_BYTES ?? 10_000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT tidak valid');
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 1) throw new Error('MAX_BODY_BYTES tidak valid');
  return Object.freeze({
    host: env.HOST ?? '127.0.0.1', port, maxBodyBytes,
    dataDir: path.resolve(ROOT, env.DATA_DIR ?? 'data'),
  });
}
