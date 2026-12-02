import { once } from 'node:events';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const server = await createApp(config);
server.listen(config.port, config.host);
try { await once(server, 'listening'); }
catch (error) {
  console.error('Server gagal dijalankan:', error.code ?? error.name);
  process.exitCode = 1;
}

if (server.listening) {
  console.log(`Sesi 26: http://${config.host}:${server.address().port}`);
  console.log('Coba GET /health; Ctrl+C untuk berhenti.');
  let closing = false;
  function shutdown(signal) {
    if (closing) return;
    closing = true;
    console.log(`${signal}: menyelesaikan request yang masih berjalan...`);
    const deadline = setTimeout(() => {
      server.closeAllConnections();
      process.exitCode = 1;
    }, 10_000);
    deadline.unref();
    server.close((error) => {
      clearTimeout(deadline);
      if (error) process.exitCode = 1;
    });
  }
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
