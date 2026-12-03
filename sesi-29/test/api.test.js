import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import SwaggerParser from '@apidevtools/swagger-parser';
import { createApp } from '../src/app.js';
import { createRepository } from '../src/repositories/bank.repository.js';
import { createBankService } from '../src/services/bank.service.js';
import { cents, decimal } from '../src/lib/money.js';
import { operations } from '../src/graphql/schema.js';

async function setup(t) {
  const repository = createRepository();
  const server = createApp({ repository }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, { token = 'demo-staff', body, headers, ...options } = {}) => fetch(base + path, {
    signal: AbortSignal.timeout(5000), ...options,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { call, repository };
}
const customer = (email = 'new@example.test') => ({ name: 'Nasabah Baru', email, phone: '08000002', segment: 'UMKM' });
const transfer = { fromAccountId: 3, toAccountId: 4, amount: '250000.00' };

test('OpenAPI 3.1 valid, operasi REST lengkap dan ada skema keamanan', async () => {
  const document = await SwaggerParser.validate(fileURLToPath(new URL('../openapi.json', import.meta.url)));
  assert.equal(document.openapi, '3.1.0');
  for (const method of ['get', 'put', 'patch', 'delete']) assert.ok(document.paths['/api/v1/customers/{id}'][method]);
  assert.equal(document.components.securitySchemes.demoBearer.scheme, 'bearer');
});
test('auth demo 401 dan permission 403 dipisahkan', async (t) => {
  const { call } = await setup(t);
  const unauthorized = await call('/api/v1/customers', { token: null });
  assert.equal(unauthorized.status, 401);
  assert.match(unauthorized.headers.get('www-authenticate'), /Bearer/);
  assert.equal((await call('/api/v1/customers', { token: 'demo-customer-7' })).status, 403);
  assert.equal((await call('/api/v1/customers/8', { token: 'demo-customer-7' })).status, 403);
  assert.equal((await call('/api/v1/customers/7', { token: 'demo-customer-7' })).status, 200);
  assert.equal((await call('/api/v1/customers', { headers: { Authorization: 'demo-staff' } })).status, 401);
});
test('POST memberi 201, Location, ETag dan field server; email duplikat 409', async (t) => {
  const { call } = await setup(t);
  const response = await call('/api/v1/customers', { method: 'POST', body: customer() });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get('location'), '/api/v1/customers/10');
  assert.equal(response.headers.get('etag'), '"customer-10-v1"');
  assert.equal((await response.json()).status, 'ACTIVE');
  assert.equal((await call('/api/v1/customers', { method: 'POST', body: customer() })).status, 409);
});
test('pagination deterministik, query ganda dan ukuran berlebih ditolak', async (t) => {
  const { call } = await setup(t);
  assert.equal((await (await call('/api/v1/customers?page=2&pageSize=1')).json()).data[0].id, 8);
  for (const query of ['page=0', 'page=1&page=2', 'pageSize=101', 'pageSize=abc']) {
    assert.equal((await call('/api/v1/customers?' + query)).status, 400);
  }
});
test('GET conditional ETag menghasilkan 304 tanpa body dan cache privat', async (t) => {
  const { call } = await setup(t);
  const response = await call('/api/v1/customers/7');
  assert.equal(response.headers.get('cache-control'), 'private, no-cache');
  const cached = await call('/api/v1/customers/7', { headers: { 'If-None-Match': `W/${response.headers.get('etag')}` } });
  assert.equal(cached.status, 304); assert.equal(await cached.text(), '');
});
test('PUT replace menghilangkan phone yang tidak dikirim, repeat tidak mengubah versi', async (t) => {
  const { call } = await setup(t);
  const input = { name: 'Rina Baru', email: 'rina@example.test', segment: 'UMKM' };
  const response = await call('/api/v1/customers/7', { method: 'PUT', body: input, headers: { 'If-Match': '"customer-7-v1"' } });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).phone, undefined);
  const repeated = await call('/api/v1/customers/7', { method: 'PUT', body: input, headers: { 'If-Match': response.headers.get('etag') } });
  assert.equal(repeated.headers.get('etag'), response.headers.get('etag'));
  assert.equal((await call('/api/v1/customers/7', { method: 'PUT', body: { name: 'Incomplete' }, headers: { 'If-Match': response.headers.get('etag') } })).status, 400);
});
test('merge PATCH mempertahankan field lain, null menghapus phone, stale ETag 412', async (t) => {
  const { call } = await setup(t);
  const headers = { 'Content-Type': 'application/merge-patch+json', 'If-Match': '"customer-7-v1"' };
  const response = await call('/api/v1/customers/7', { method: 'PATCH', body: { phone: null }, headers });
  assert.equal(response.status, 200);
  const result = await response.json(); assert.equal(result.name, 'Rina Contoh'); assert.equal(result.phone, undefined);
  assert.equal((await call('/api/v1/customers/7', { method: 'PATCH', body: { name: 'Old' }, headers })).status, 412);
  assert.equal((await call('/api/v1/customers/7', { method: 'PATCH', body: { name: 'No tag' }, headers: { 'Content-Type': 'application/merge-patch+json' } })).status, 428);
});
test('dua PATCH memakai ETag sama hanya satu yang commit', async (t) => {
  const { call } = await setup(t);
  const results = await Promise.all(['A', 'B'].map((name) => call('/api/v1/customers/7', { method: 'PATCH', body: { name }, headers: { 'Content-Type': 'application/merge-patch+json', 'If-Match': '"customer-7-v1"' } })));
  assert.deepEqual(results.map((row) => row.status).sort(), [200, 412]);
});
test('DELETE menolak customer yang punya rekening; delete ulang boleh 404', async (t) => {
  const { call } = await setup(t);
  assert.equal((await call('/api/v1/customers/7', { method: 'DELETE' })).status, 409);
  const created = await (await call('/api/v1/customers', { method: 'POST', body: customer() })).json();
  const response = await call(`/api/v1/customers/${created.id}`, { method: 'DELETE' });
  assert.equal(response.status, 204); assert.equal(await response.text(), '');
  assert.equal((await call(`/api/v1/customers/${created.id}`, { method: 'DELETE' })).status, 404);
});
test('account ownership, masking dan status-only update', async (t) => {
  const { call } = await setup(t);
  const account = await (await call('/api/v1/accounts/3', { token: 'demo-customer-7' })).json();
  assert.equal(account.accountNo, '******7890'); assert.equal(typeof account.balance, 'string');
  assert.equal((await call('/api/v1/accounts/4', { token: 'demo-customer-7' })).status, 403);
  const options = { method: 'PATCH', headers: { 'Content-Type': 'application/merge-patch+json' } };
  assert.equal((await call('/api/v1/accounts/3', { ...options, body: { balance: '1.00' } })).status, 400);
  assert.equal((await call('/api/v1/accounts/3', { ...options, body: { status: 'BLOCKED' } })).status, 200);
});
test('pembukaan rekening harus untuk customer aktif dan tidak menerima balance client', async (t) => {
  const { call } = await setup(t);
  assert.equal((await call('/api/v1/customers/9/accounts', { method: 'POST', body: { type: 'SAVINGS' } })).status, 409);
  assert.equal((await call('/api/v1/customers/7/accounts', { method: 'POST', body: { type: 'SAVINGS', balance: '10.00' } })).status, 400);
  const response = await call('/api/v1/customers/7/accounts', { method: 'POST', body: { type: 'SAVINGS' } });
  assert.equal(response.status, 201); assert.equal((await response.json()).balance, '0.00');
});
test('retry concurrent dengan idempotency key memindahkan saldo dummy satu kali', async (t) => {
  const { call, repository } = await setup(t);
  const options = { method: 'POST', body: transfer, headers: { 'Idempotency-Key': 'A1' } };
  const responses = await Promise.all([call('/api/v1/transfers', options), call('/api/v1/transfers', options)]);
  assert.ok(responses.every((response) => response.status === 201));
  const data = await Promise.all(responses.map((response) => response.json()));
  assert.deepEqual(data[0], data[1]);
  assert.equal(repository.read().transfers.length, 1);
  assert.equal(repository.read().accounts[0].balance, '14300000.00');
  assert.equal(repository.read().accounts[1].balance, '5250000.00');
  assert.equal((await call('/api/v1/transfers/981')).status, 200);
});
test('idempotency key body beda 409, key kosong 400, nominal numeric ditolak', async (t) => {
  const { call } = await setup(t);
  const options = { method: 'POST', headers: { 'Idempotency-Key': 'A1' }, body: transfer };
  await call('/api/v1/transfers', options);
  assert.equal((await call('/api/v1/transfers', { ...options, body: { ...transfer, amount: '1.00' } })).status, 409);
  assert.equal((await call('/api/v1/transfers', { method: 'POST', body: transfer })).status, 400);
  assert.equal((await call('/api/v1/transfers', { ...options, body: { ...transfer, amount: 250000 } })).status, 400);
});
test('transfer gagal tidak mengubah saldo atau idempotency state', async (t) => {
  const { call, repository } = await setup(t);
  const before = repository.read();
  const response = await call('/api/v1/transfers', { method: 'POST', body: { ...transfer, amount: '20000000.00' }, headers: { 'Idempotency-Key': 'bad' } });
  assert.equal(response.status, 409); assert.deepEqual(repository.read(), before);
});
test('mutasi terfilter tanggal dan pagination, tanggal palsu ditolak', async (t) => {
  const { call } = await setup(t);
  await call('/api/v1/transfers', { method: 'POST', body: transfer, headers: { 'Idempotency-Key': 'A1' } });
  const result = await (await call('/api/v1/accounts/3/transactions?pageSize=1')).json();
  assert.equal(result.total, 1); assert.equal(result.data[0].type, 'DEBIT');
  assert.equal((await call('/api/v1/accounts/3/transactions?from=2026-02-30')).status, 400);
});
test('field yang tidak diizinkan, media type salah, method salah dan route hilang', async (t) => {
  const { call } = await setup(t);
  assert.equal((await call('/api/v1/customers', { method: 'POST', body: { ...customer(), role: 'ADMIN' } })).status, 400);
  assert.equal((await call('/api/v1/customers/7', { method: 'PATCH', body: { name: 'X' } })).status, 415);
  const unsupported = await call('/api/v1/accounts/3', { method: 'DELETE' });
  assert.equal(unsupported.status, 405); assert.match(unsupported.headers.get('allow'), /PATCH/);
  assert.equal((await call('/api/v1/no-resource')).status, 404);
});
test('GraphQL query memilih field dan nested accounts memakai service yang sama', async (t) => {
  const { call } = await setup(t);
  const simple = await (await call('/graphql', { method: 'POST', body: { query: operations.CustomerName, variables: { id: '7' } } })).json();
  assert.deepEqual(Object.keys(simple.data.customer), ['id', 'name']);
  const nested = await (await call('/graphql', { method: 'POST', body: { query: operations.CustomerAccounts, variables: { id: '7' } } })).json();
  assert.equal(nested.data.customer.accounts[0].balance, '14550000.00');
});
test('GraphQL error ada pada errors; query di luar allowlist ditolak', async (t) => {
  const { call } = await setup(t);
  const response = await call('/graphql', { token: 'demo-customer-7', method: 'POST', body: { query: operations.CustomerAccounts, variables: { id: '8' } } });
  assert.equal(response.status, 200); assert.equal((await response.json()).errors[0].extensions.code, 'FORBIDDEN');
  assert.equal((await call('/graphql', { method: 'POST', body: { query: '{ __schema { queryType { name } } }' } })).status, 400);
});
test('GraphQL mutation memakai If-Match serta permission service', async (t) => {
  const { call } = await setup(t);
  const body = { query: operations.RenameCustomer, variables: { id: '7', name: 'Rina GraphQL', ifMatch: '"customer-7-v1"' } };
  const result = await (await call('/graphql', { method: 'POST', body })).json();
  assert.equal(result.data.renameCustomer.name, 'Rina GraphQL');
  const stale = await (await call('/graphql', { method: 'POST', body })).json();
  assert.equal(stale.errors[0].extensions.code, 'PRECONDITION_FAILED');
});
test('presisi string uang dan rollback repository tidak memakai float', async () => {
  assert.equal(decimal(cents('12345678901234567.89')), '12345678901234567.89');
  assert.throws(() => cents('0.1')); assert.throws(() => cents(0.1));
  const repo = createRepository();
  const before = repo.read();
  await assert.rejects(repo.transaction((state) => { state.accounts[0].balance = '0.00'; throw new Error('fail'); }));
  assert.deepEqual(repo.read(), before);
  const service = createBankService(repo);
  await assert.rejects(service.customer({ role: 'CUSTOMER', customerId: 8 }, 7), { code: 'FORBIDDEN' });
});
