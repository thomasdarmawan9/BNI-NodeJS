import { once } from 'node:events';
import { createRuntime } from '../src/runtime.js';
import { createApp } from '../src/app.js';

const { db } = await createRuntime({ demo: true });
const server = createApp({ db }).listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;
console.log('DEMO OFFLINE: fixture lokal, bukan koneksi Oracle.');
try {
  for (const path of ['/health', '/api/customers?segment=UMKM&q=contoh', '/api/customers/1', '/api/customers/999',
    '/api/customers/abc', '/api/customers/1/accounts', '/api/alp/orders?status=PAID',
    '/api/alp/orders?status=' + encodeURIComponent("' OR '1'='1"), '/api/alp/orders/1/items']) {
    const response = await fetch(base + path);
    console.log(response.status, path, await response.text());
  }
} finally { await new Promise((resolve) => server.close(resolve)); await db.closePool(); }
