import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { createDemoDatabase } from '../src/db/demo.js';
import { createCustomersRepository } from '../src/repositories/customers.repository.js';
import { SQL } from '../src/db/sql.js';

async function setup(t, db = createDemoDatabase()) {
  const server = createApp({ db }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return (path) => fetch(`http://127.0.0.1:${server.address().port}${path}`, { signal: AbortSignal.timeout(5000) });
}
test('health offline ditandai demo, tidak pernah menyatakan Oracle up', async (t) => {
  const get = await setup(t);
  const response = await get('/health'), body = await response.json();
  assert.equal(body.db, 'demo'); assert.equal(body.mode, 'demo'); assert.equal(body.pool, null);
  assert.match(body.dbTime, /\+07:00$/); assert.equal(response.headers.get('x-data-mode'), 'demo');
});
test('health Oracle benar-benar query, gagal memberi 503 tanpa detail koneksi', async (t) => {
  let called = false;
  const get = await setup(t, { kind: 'oracle', async query(sql) { called = sql === SQL.health; throw new Error('PRIVATE_PASSWORD'); }, poolStatus() {} });
  const response = await get('/health');
  assert.equal(response.status, 503); assert.equal(called, true);
  const text = await response.text(); assert.equal(JSON.parse(text).db, 'down'); assert.doesNotMatch(text, /PRIVATE_PASSWORD/);
});
test('list customer, filter UMKM dan pencarian nama menghasilkan total sesuai PPT', async (t) => {
  const get = await setup(t);
  assert.equal((await (await get('/api/customers')).json()).total, 12);
  const filtered = await (await get('/api/customers?segment=UMKM&q=contoh')).json();
  assert.equal(filtered.total, 6); assert.ok(filtered.data.every((row) => row.segment === 'UMKM'));
  assert.equal((await (await get('/api/customers?q=' + encodeURIComponent("' OR '1'='1"))).json()).total, 0);
});
test('customer detail 200, id tidak ada 404, input rusak 400', async (t) => {
  const get = await setup(t);
  const first = await (await get('/api/customers/1')).json();
  assert.deepEqual(first, { id: 1, cifNo: 'CIF-SIM-0001', fullName: 'Rina Contoh', segment: 'UMKM', branchCode: 'KCP-SIM-01' });
  assert.equal((await get('/api/customers/999')).status, 404);
  for (const id of ['abc', '0', '-1', '1.5', '1e0', '9007199254740992']) assert.equal((await get('/api/customers/' + id)).status, 400);
});
test('accounts mengikuti parent dan nominal tetap string', async (t) => {
  const get = await setup(t);
  const body = await (await get('/api/customers/1/accounts')).json();
  assert.deepEqual(body.data.map((row) => row.accountNo), ['SIM-1000001', 'SIM-1000002']);
  assert.ok(body.data.every((row) => typeof row.balance === 'string'));
  assert.equal((await get('/api/customers/999/accounts')).status, 404);
});
test('parameter ganda dan filter terlalu panjang ditolak sebelum query', async (t) => {
  const get = await setup(t);
  for (const query of ['segment=UMKM&segment=INDIVIDU', 'q=a&q=b', 'segment=OTHER', 'q=' + 'x'.repeat(101)]) {
    assert.equal((await get('/api/customers?' + query)).status, 400);
  }
});
test('repository memakai SQL tetap dan bind terpisah serta mapping NUMBER string', async () => {
  const calls = [];
  const db = { async query(sql, binds) {
    calls.push({ sql, binds });
    return { rows: [{ CUSTOMER_ID: '1', CIF_NO: 'CIF-SIM-0001', FULL_NAME: 'Rina Contoh', SEGMENT: 'UMKM', BRANCH_CODE: 'KCP-SIM-01' }] };
  } };
  const data = await createCustomersRepository(db).list({ segment: null, q: "' OR '1'='1" });
  assert.equal(calls[0].sql, SQL.customers); assert.equal(calls[0].binds.q, "' OR '1'='1"); assert.equal(data[0].id, 1);
});
test('error Oracle ke HTTP tidak mengekspos query atau password', async (t) => {
  const get = await setup(t, { kind: 'oracle', async query() { throw Object.assign(new Error('PRIVATE_CONNECTION'), { code: 'NJS-503' }); } });
  const response = await get('/api/customers');
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /PRIVATE_CONNECTION/);
});
