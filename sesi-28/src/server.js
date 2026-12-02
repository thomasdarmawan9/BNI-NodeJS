import { createApp } from './app.js';
import { loadConfig } from './config.js';

const { port, host } = loadConfig();
const app = createApp({ enableExamples: process.env.NODE_ENV !== 'production' });
const server = app.listen(port, host, (error) => {
  if (error) { console.error('START_FAILED', error.code); process.exitCode = 1; return; }
  console.log(`Sesi 28: http://${host}:${server.address().port} — Ctrl+C untuk berhenti`);
});
server.requestTimeout = 15_000;
server.headersTimeout = 10_000;
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  const timer = setTimeout(() => { server.closeAllConnections(); process.exitCode = 1; }, 10_000);
  timer.unref();
  server.close(() => clearTimeout(timer));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
