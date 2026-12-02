import { once } from 'node:events';
import { createApp } from '../src/app.js';

const server = createApp({ logger: { info() {}, error() {} } }).listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;
async function call(path, options) {
  const response = await fetch(base + path, options);
  console.log(response.status, path, await response.text());
}
const json = (value, channel = 'MOBILE') => ({
  method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Channel': channel }, body: JSON.stringify(value),
});
try {
  await call('/health');
  await call('/examples/flow');
  await call('/api/transfers', json({ to: '1234567890', amount: 250000, role: 'ADMIN', status: 'APPROVED' }));
  await call('/api/transfers', json({ to: '1234567890', amount: '250000' }));
  await call('/api/transfers', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Channel': 'WEB' },
    body: 'to=1234567890&amount=250000&note=%20Latihan%20',
  });
  await call('/api/transfers', json({ to: '1234567891', amount: 1000 }));
  await call('/api/transfers', json({ to: '1234567890', amount: 2000000 }));
  await call('/api/transfers', json({ to: '1234567890', amount: 1000 }, 'ATM'));
  await call('/api/transactions?sort=amount&page=1&size=2');
  await call('/api/transactions?sort=toString');
  await call('/examples/skip-route/0');
  await call('/examples/skip-router');
  await call('/examples/errors/async');
  await call('/examples/errors/callback');
  await call('/examples/errors/internal');
  await call('/tidak-ada');
} finally { await new Promise((resolve) => server.close(resolve)); }
