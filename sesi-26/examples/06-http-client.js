import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';

// Server sementara; tidak mengubah data server utama atau memerlukan port 3000.
const dataDir = await mkdtemp(path.join(tmpdir(), 'bni-sesi26-demo-'));
const server = await createApp({ dataDir });
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (route, body) => {
    const response = await fetch(base + route, body ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    } : {});
    console.log(response.status, route, await response.text());
  };
  await call('/health');
  await call('/logs', { action: 'TRANSFER', accountNo: '1234567890' });
  await call('/logs');
  await call('/records', { title: 'Latihan file JSON José' });
  await call('/records');
  await call('/accounts/statement?month=2026-11');
  await call('/accounts/statement?month=../../.env');
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (!path.resolve(dataDir).startsWith(path.join(tmpdir(), 'bni-sesi26-demo-'))) {
    throw new Error('Directory cleanup di luar folder demo');
  }
  await rm(dataDir, { recursive: true, force: true });
}
