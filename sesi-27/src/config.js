export function loadConfig(env = process.env) {
  const port = Number(env.PORT ?? 3027);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT tidak valid');
  return { port, host: env.HOST ?? '127.0.0.1' };
}
