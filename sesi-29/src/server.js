import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3029);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT tidak valid');
const server = createApp().listen(port, process.env.HOST ?? '127.0.0.1', (error) => {
  if (error) { console.error('START_FAILED', error.code); process.exitCode = 1; return; }
  console.log(`Sesi 29 (demo): http://127.0.0.1:${server.address().port}`);
});
server.requestTimeout = 15000; server.headersTimeout = 10000;
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  const timer = setTimeout(() => { server.closeAllConnections(); process.exitCode = 1; }, 10000).unref();
  server.close(() => clearTimeout(timer));
}
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
