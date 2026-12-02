import { once } from 'node:events';
import { createApp } from '../src/app.js';

const server = createApp().listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;
try {
  for (const route of ['/health', '/api/accounts/summary', '/api/accounts/7/balance',
    '/api/accounts/8/balance', '/api/accounts/abc', '/api/customers/1/accounts/SAV',
    '/api/transactions?type=CREDIT&page=1&size=2', '/examples/users', '/examples/users/7',
    '/examples/files/a/b.csv', '/examples/catch-all/', '/api/tidak-ada']) {
    const response = await fetch(base + route);
    console.log(response.status, route, await response.text());
  }
  for (const route of ['/accounts', '/assets/app.css', '/tidak-ada']) {
    const response = await fetch(base + route);
    const body = await response.text();
    console.log(response.status, route, response.headers.get('content-type'), `${body.length} karakter`);
  }
} finally { await new Promise((resolve) => server.close(resolve)); }
