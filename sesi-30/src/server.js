import { once } from 'node:events';
import { createRuntime } from './runtime.js';
import { createApp } from './app.js';

try {
  const { config, db } = await createRuntime({ demo: process.argv.includes('--demo') });
  const server = createApp({ db }).listen(config.port, config.host);
  try { await once(server, 'listening'); }
  catch (error) { await db.closePool(); throw error; }
  console.log(`Sesi 30 (${db.kind}): http://${config.host}:${server.address().port}`);
  if (db.kind === 'demo') console.log('DEMO OFFLINE: tidak tersambung ke Oracle.');
  else console.log('Pool siap:', db.poolStatus());
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  let closing = false;
  async function shutdown(signal) {
    if (closing) return;
    closing = true;
    console.log(`${signal}: menutup HTTP lalu pool...`);
    const timer = setTimeout(() => { server.closeAllConnections(); process.exitCode = 1; }, 10000).unref();
    try {
      await new Promise((resolve) => server.close(resolve));
      await db.closePool();
      console.log('Pool ditutup');
    } catch { process.exitCode = 1; }
    finally { clearTimeout(timer); }
  }
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
} catch (error) {
  console.error('START_FAILED', error.code ?? error.message);
  process.exitCode = 1;
}
