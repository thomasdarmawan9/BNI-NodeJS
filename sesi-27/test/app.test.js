import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { createAccountsRepository } from '../src/repositories/accounts.repository.js';
import { createAccountsService } from '../src/services/accounts.service.js';
import { BusinessError, NotFoundError } from '../src/errors.js';
import { loadConfig } from '../src/config.js';

async function setup(t, options) {
  const server = createApp({ logger: { error() {} }, ...options }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  return (path, options) => fetch(base + path, { signal: AbortSignal.timeout(5000), ...options });
}

test('health dan Express fingerprint dinonaktifkan', async (t) => {
  const get = await setup(t);
  const response = await get('/health');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.deepEqual(await response.json(), { status: 'ok', session: 27 });
});
test('rekening di-mask, saldo rekening blocked tidak ikut detail', async (t) => {
  const get = await setup(t);
  const account = await (await get('/api/accounts/7')).json();
  assert.equal(account.data.maskedNo, '******7890');
  assert.equal(account.data.accountNo, undefined);
  assert.equal((await (await get('/api/accounts/8')).json()).data.balance, null);
});
test('summary tidak tertangkap oleh route /:id', async (t) => {
  const get = await setup(t);
  const response = await get('/api/accounts/summary');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { total: 3, active: 2, blocked: 1, totalActiveBalance: 7500000, currency: 'IDR' });
});
test('router.param menolak ID invalid dan unsafe integer', async (t) => {
  const get = await setup(t);
  for (const id of ['abc', '0', '-1', '1.5', '1e0', '9007199254740992']) {
    const response = await get(`/api/accounts/${id}`);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'INVALID_ID');
  }
});
test('saldo aktif sukses, blocked 409, data hilang berbeda dari route hilang', async (t) => {
  const get = await setup(t);
  assert.equal((await (await get('/api/accounts/7/balance')).json()).balance, 5000000);
  const blocked = await get('/api/accounts/8/balance');
  assert.equal(blocked.status, 409);
  assert.equal((await blocked.json()).error.code, 'ACCOUNT_BLOCKED');
  const missing = await get('/api/accounts/999');
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error.code, 'ACCOUNT_NOT_FOUND');
  assert.equal((await (await get('/api/unknown')).json()).error.code, 'NOT_FOUND');
});
test('nested Router menerima parameter parent melalui mergeParams', async (t) => {
  const get = await setup(t);
  const all = await (await get('/api/customers/1/accounts')).json();
  assert.equal(all.customerId, 1);
  assert.equal(all.data.length, 2);
  const filtered = await (await get('/api/customers/1/accounts/SAV')).json();
  assert.deepEqual(filtered.data.map((row) => row.id), [7]);
  assert.equal((await get('/api/customers/abc/accounts')).status, 400);
  assert.equal((await get('/api/customers/1/accounts/INVALID')).status, 400);
});
test('filter dan pagination bekerja serta menolak query ganda/salah', async (t) => {
  const get = await setup(t);
  const result = await (await get('/api/transactions?type=CREDIT&page=2&size=1')).json();
  assert.equal(result.data[0].id, 'TRX-003');
  assert.equal(result.total, 2);
  for (const query of ['page=0', 'size=101', 'page=1&page=2', 'type=DEBIT&type=CREDIT', 'type=INVALID']) {
    assert.equal((await get('/api/transactions?' + query)).status, 400, query);
  }
});
test('pola Express 5 optional, wildcard array dan root wildcard bekerja', async (t) => {
  const get = await setup(t);
  assert.deepEqual(await (await get('/examples/users')).json(), { id: null });
  assert.deepEqual(await (await get('/examples/users/7')).json(), { id: 7 });
  assert.deepEqual(await (await get('/examples/files/a/b.csv')).json(), { segments: ['a', 'b.csv'] });
  assert.deepEqual(await (await get('/examples/catch-all/')).json(), { segments: [] });
  assert.deepEqual(await (await get('/examples/catch-all/a/b')).json(), { segments: ['a', 'b'] });
});
test('GET POST PUT PATCH DELETE dan header Location', async (t) => {
  const get = await setup(t);
  for (const method of ['GET', 'POST', 'PUT', 'PATCH']) {
    const response = await get('/examples/methods', { method });
    assert.equal(response.status, method === 'POST' ? 201 : 200);
    assert.equal((await response.json()).method, method);
    if (method === 'POST') assert.equal(response.headers.get('location'), '/examples/methods');
  }
  const deleted = await get('/examples/methods', { method: 'DELETE' });
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), '');
});
test('array path, redirect tetap dan router.all untuk method unsupported', async (t) => {
  const get = await setup(t);
  assert.equal(await (await get('/examples/hello')).text(), await (await get('/examples/hi')).text());
  const redirect = await get('/examples/old-home', { redirect: 'manual' });
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get('location'), '/');
  const response = await get('/examples/only-get', { method: 'POST' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
});
test('EJS meng-escape nama, memakai partial/helper, dan tidak membocorkan rekening', async (t) => {
  const repository = createAccountsRepository({ accounts: [
    { id: 7, customerId: 1, accountNo: '1234567890', holderName: '<script>alert(1)</script>', type: 'SAV', status: 'ACTIVE', balance: 500000 },
  ] });
  const get = await setup(t, { repository });
  const response = await get('/accounts?title=override&view=bad');
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>|1234567890|override/);
  assert.match(html, /\*{6}7890/);
  assert.match(html, /500\.000/);
  assert.match(html, /Daftar Rekening/);
});
test('static memakai root khusus dan path absolut', async (t) => {
  const get = await setup(t);
  const css = await get('/assets/app.css');
  assert.equal(css.status, 200);
  assert.match(css.headers.get('content-type'), /css/);
  assert.match(css.headers.get('cache-control'), /max-age=3600/);
  assert.equal((await get('/assets/.env')).status, 404);
  assert.equal((await get('/package.json')).status, 404);
});
test('404 browser adalah HTML dan path di-escape', async (t) => {
  const get = await setup(t);
  const response = await get('/tidak-ada');
  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(await response.text(), /tidak-ada/);
});
test('rejected promise repository otomatis menjadi 500 aman di Express 5', async (t) => {
  const get = await setup(t, { repository: { async findById() { throw new Error('PRIVATE_PATH'); } } });
  const response = await get('/api/accounts/7');
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: { code: 'INTERNAL_ERROR' } });
});
test('service bebas Express dan repository mengembalikan salinan', async () => {
  const repo = createAccountsRepository();
  const account = await repo.findById(7);
  account.balance = -1;
  assert.equal((await repo.findById(7)).balance, 5000000);
  const service = createAccountsService(repo);
  await assert.rejects(service.getBalance(8), BusinessError);
  await assert.rejects(service.getBalance(999), NotFoundError);
});
test('konfigurasi port valid dan invalid', () => {
  assert.equal(loadConfig({}).port, 3027);
  assert.equal(loadConfig({ PORT: '0' }).port, 0);
  assert.throws(() => loadConfig({ PORT: '-1' }), /PORT/);
  assert.throws(() => loadConfig({ PORT: 'abc' }), /PORT/);
});
