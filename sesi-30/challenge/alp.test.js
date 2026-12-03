import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './server-uji.js';

test('ALP daftar berurutan dan total sesuai', async (t) => {
  const { get } = await startServer(t);
  const response = await get('/api/alp/orders');
  assert.equal(response.status, 200);
  const result = await response.json(); assert.equal(result.total, 3);
  assert.deepEqual(result.data.map((row) => row.id), [1, 2, 3]);
});
test('ALP filter cocok sebagian dan payload injection tidak mengubah hasil', async (t) => {
  const { get } = await startServer(t);
  const paid = await get('/api/alp/orders?status=PAID');
  assert.equal(paid.status, 200);
  const filtered = await paid.json(); assert.equal(filtered.total, 2);
  assert.ok(filtered.data.every((row) => row.status === 'PAID'));
  const injected = await get('/api/alp/orders?status=' + encodeURIComponent("' OR '1'='1"));
  assert.equal(injected.status, 200); assert.equal((await injected.json()).total, 0);
});
test('ALP detail sukses dengan tipe id number dan uang string', async (t) => {
  const { get } = await startServer(t);
  const response = await get('/api/alp/orders/1');
  assert.equal(response.status, 200);
  const row = await response.json(); assert.equal(row.id, 1); assert.equal(typeof row.totalAmount, 'string');
});
test('ALP detail tidak ada 404 dan id rusak 400', async (t) => {
  const { get } = await startServer(t);
  const missing = await get('/api/alp/orders/999');
  assert.equal(missing.status, 404); assert.equal((await missing.json()).error.code, 'NOT_FOUND');
  for (const id of ['abc', '0', '1.5']) assert.equal((await get('/api/alp/orders/' + id)).status, 400);
});
test('ALP data anak milik dua induk berbeda dan tidak tercampur', async (t) => {
  const { get } = await startServer(t);
  for (const id of [1, 2]) {
    const response = await get(`/api/alp/orders/${id}/items`);
    assert.equal(response.status, 200);
    const { data } = await response.json(); assert.ok(data.length > 0); assert.ok(data.every((row) => row.orderId === id));
  }
});
test('ALP child dengan parent tidak ada memberi 404, bukan array kosong', async (t) => {
  const { get } = await startServer(t);
  const response = await get('/api/alp/orders/999/items');
  assert.equal(response.status, 404); assert.equal((await response.json()).error.code, 'NOT_FOUND');
});
