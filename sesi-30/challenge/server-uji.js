import { once } from 'node:events';
import { createRuntime } from '../src/runtime.js';
import { createApp } from '../src/app.js';

export async function startServer(t) {
  const runtime = await createRuntime({ demo: process.env.ORACLE_INTEGRATION !== '1' });
  const server = createApp(runtime).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); await runtime.db.closePool(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { ...runtime, base, get: (path) => fetch(base + path, { signal: AbortSignal.timeout(10000) }) };
}
