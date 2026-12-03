import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRuntime } from '../src/runtime.js';
import { createApp } from '../src/app.js';
import { fixture } from '../fixtures/data.js';

try {
  const demo = process.argv.includes('--demo');
  const { db } = await createRuntime({ demo });
  const server = createApp({ db }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = async (path) => {
    const response = await fetch(base + path, { signal: AbortSignal.timeout(10000) });
    return { status: response.status, body: await response.json() };
  };
  const results = [];
  async function criterion(name, max, check) {
    try { await check(); results.push({ name, score: max, max }); }
    catch (error) { results.push({ name, score: 0, max }); console.log('Catatan:', name, error.message.slice(0, 160)); }
  }
  try {
    // Mode Oracle: baseline SELECT terpisah dari repository endpoint.
    const expected = demo ? fixture().orders : (await db.query('SELECT order_id, customer_name, status, total_amount FROM mkt_orders ORDER BY order_id')).rows
      .map((row) => ({ id: Number(row.ORDER_ID), customerName: row.CUSTOMER_NAME, status: row.STATUS, totalAmount: String(row.TOTAL_AMOUNT) }));
    const expectedItems = demo ? fixture().items : (await db.query('SELECT item_id, order_id, product_name, quantity, unit_price FROM mkt_order_items ORDER BY item_id')).rows
      .map((row) => ({ id: Number(row.ITEM_ID), orderId: Number(row.ORDER_ID), productName: row.PRODUCT_NAME, quantity: Number(row.QUANTITY), unitPrice: String(row.UNIT_PRICE) }));
    const list = await get('/api/alp/orders');
    await criterion('Daftar sesuai data', 10, () => { assert.equal(list.status, 200); assert.deepEqual(list.body.data, expected); });
    await criterion('Total sesuai data', 5, () => assert.equal(list.body.total, expected.length));
    await criterion('Filter query string', 10, async () => {
      const result = await get('/api/alp/orders?status=PAID');
      assert.equal(result.status, 200); assert.deepEqual(result.body.data, expected.filter((row) => row.status === 'PAID'));
      assert.equal(result.body.total, result.body.data.length);
    });
    await criterion('Input injection tidak tembus', 10, async () => {
      const result = await get('/api/alp/orders?status=' + encodeURIComponent("' OR '1'='1"));
      assert.ok(result.status === 400 || (result.status === 200 && result.body.data.length === 0));
    });
    await criterion('Detail 200', 10, async () => { const r = await get('/api/alp/orders/' + expected[0].id); assert.equal(r.status, 200); assert.deepEqual(r.body, expected[0]); });
    const absent = Math.max(...expected.map((row) => row.id)) + 999;
    await criterion('Detail 404', 5, async () => { const r = await get('/api/alp/orders/' + absent); assert.equal(r.status, 404); assert.equal(r.body.error.code, 'NOT_FOUND'); });
    await criterion('Detail 400', 5, async () => {
      for (const id of ['abc', '0', '1.5']) { const r = await get('/api/alp/orders/' + id); assert.equal(r.status, 400); assert.equal(r.body.error.code, 'VALIDATION_ERROR'); }
    });
    await criterion('Data anak dua induk', 10, async () => {
      for (const parent of expected.slice(0, 2)) { const r = await get(`/api/alp/orders/${parent.id}/items`); assert.equal(r.status, 200); assert.deepEqual(r.body.data, expectedItems.filter((row) => row.orderId === parent.id)); }
    });
    await criterion('Parent tidak ada 404', 5, async () => assert.equal((await get(`/api/alp/orders/${absent}/items`)).status, 404));
    await criterion('Minimal empat test tim lulus', 10, async () => {
      const output = await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, ['--test', '--test-reporter=tap', 'challenge/alp.test.js'], {
          cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, ORACLE_INTEGRATION: demo ? '0' : '1' },
        });
        let text = ''; child.stdout.on('data', (chunk) => { text += chunk; }); child.stderr.on('data', (chunk) => { text += chunk; });
        child.once('error', reject); child.once('close', (code) => code === 0 ? resolve(text) : reject(new Error('Test tim gagal')));
      });
      assert.ok(Number(/# pass (\d+)/.exec(output)?.[1]) >= 4);
    });
    console.log(demo ? 'PENILAIAN LATIHAN OFFLINE (fixture, bukan verifikasi Oracle)' : 'PENILAIAN LATIHAN ORACLE (baseline SELECT)');
    console.table(results);
    const total = results.reduce((sum, row) => sum + row.score, 0);
    console.log(`Subtotal otomatis: ${total}/80; penilaian manual 20 poin tetap memerlukan reviewer.`);
    if (total !== 80) process.exitCode = 1;
  } finally { await new Promise((resolve) => server.close(resolve)); await db.closePool(); }
} catch (error) { console.error('LAB_CHECK_FAILED', error.code ?? error.message); process.exitCode = 1; }
