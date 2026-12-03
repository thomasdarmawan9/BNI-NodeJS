import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { operations } from '../src/graphql/schema.js';

const server = createApp().listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;
async function call(path, { method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(base + path, { method, headers: { Authorization: 'Bearer demo-staff', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await response.text();
  console.log(response.status, method, path, text);
  return { response, body: text ? JSON.parse(text) : undefined };
}
try {
  const created = await call('/api/v1/customers', { method: 'POST', body: { name: 'Toko Contoh', email: 'toko@example.test', phone: '08001', segment: 'SME' } });
  const location = created.response.headers.get('location');
  const current = await call(location);
  await call(location, { method: 'PATCH', headers: { 'Content-Type': 'application/merge-patch+json', 'If-Match': current.response.headers.get('etag') }, body: { phone: null } });
  await call(location, { method: 'PATCH', headers: { 'Content-Type': 'application/merge-patch+json', 'If-Match': current.response.headers.get('etag') }, body: { name: 'Stale' } });
  await call(location, { method: 'DELETE' });
  const transfer = { fromAccountId: 3, toAccountId: 4, amount: '250000.00' };
  for (let i = 0; i < 2; i++) await call('/api/v1/transfers', { method: 'POST', headers: { 'Idempotency-Key': 'demo-A1' }, body: transfer });
  await call('/api/v1/accounts/3/transactions');
  await call('/api/v1/customers/7', { method: 'DELETE' });
  await call('/graphql', { method: 'POST', body: { query: operations.CustomerAccounts, variables: { id: '7' } } });
} finally { await new Promise((resolve) => server.close(resolve)); }
