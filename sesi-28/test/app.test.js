import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { createApp } from '../src/app.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { parseSort, parsePaging } from '../src/validation/query.js';
import { transferRules } from '../src/validation/transfer.rules.js';
import { loadConfig } from '../src/config.js';

async function setup(t, options = {}) {
  const logs = [], errors = [];
  const server = createApp({ logger: { info: (entry) => logs.push(entry), error: (entry) => errors.push(entry) }, ...options })
    .listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, options) => fetch(base + path, { signal: AbortSignal.timeout(5000), ...options });
  const post = (body, channel = 'MOBILE') => call('/api/transfers', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Channel': channel }, body: JSON.stringify(body),
  });
  return { call, post, logs, errors, base };
}

test('request context, logger finish dan header security berjalan sebelum router', async (t) => {
  const { call, logs } = await setup(t);
  const response = await call('/health', { headers: { 'X-Request-Id': 'UNTRUSTED_ID' } });
  assert.deepEqual(await response.json(), { status: 'ok', session: 28 });
  const id = response.headers.get('x-request-id');
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.notEqual(id, 'UNTRUSTED_ID');
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(response.headers.get('content-security-policy'));
  assert.equal(logs[0].id, id);
  assert.equal(logs[0].status, 200);
  assert.ok(logs[0].ms >= 0);
});
test('transfer JSON valid, masking, allowlist field dan status server', async (t) => {
  const { post } = await setup(t);
  const response = await post({ to: '1234567890', amount: 250000, note: ' Latihan ',
    status: 'APPROVED', role: 'ADMIN', balance: 999999999, sourceAccount: 'other' });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.data.toMasked, '******7890');
  assert.equal(body.data.status, 'SIMULATED');
  assert.equal(body.data.note, 'Latihan');
  for (const field of ['to', 'role', 'balance', 'sourceAccount']) assert.equal(body.data[field], undefined);
  assert.equal(body.requestId, response.headers.get('x-request-id'));
});
test('JSON nominal string, pecahan, nol, negatif, null, array dan unsafe ditolak', async (t) => {
  const { post } = await setup(t);
  for (const amount of ['250000', 0.1, 0, -1, null, [250000], 1e21]) {
    const response = await post({ to: '1234567890', amount });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'VALIDATION_ERROR');
  }
});
test('seluruh field invalid dikumpulkan tanpa menyertakan nilainya', async (t) => {
  const { post } = await setup(t);
  const response = await post({ to: 'SECRET_INVALID_ACCOUNT', amount: -1, note: 'a'.repeat(101) });
  const body = await response.json();
  assert.deepEqual(body.error.details, [{ field: 'to' }, { field: 'amount' }, { field: 'note' }]);
  assert.doesNotMatch(JSON.stringify(body), /SECRET_INVALID_ACCOUNT/);
});
test('primitive, array dan null pada JSON ditolak dengan error seragam', async (t) => {
  const { post } = await setup(t);
  for (const value of [null, [], 1, 'teks']) {
    const response = await post(value);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'VALIDATION_ERROR');
  }
});
test('form dikonversi eksplisit, tetapi array dan pecahan form ditolak', async (t) => {
  const { call } = await setup(t);
  const form = (body) => call('/api/transfers', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Channel': 'WEB' }, body,
  });
  const response = await form('to=1234567890&amount=250000&note=%20Praktik%20');
  assert.equal(response.status, 201);
  const result = await response.json();
  assert.equal(result.data.amount, 250000);
  assert.equal(result.data.note, 'Praktik');
  for (const amount of ['amount=1&amount=2', 'amount=1.5', 'amount=', 'amount=1e3']) {
    assert.equal((await form('to=1234567890&' + amount)).status, 400);
  }
});
test('factory channel menolak channel tidak dikenal atau tidak dikirim', async (t) => {
  const { post, call } = await setup(t);
  assert.equal((await post({ to: '1234567890', amount: 1 }, 'ATM')).status, 403);
  const response = await call('/api/transfers', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"to":"1234567890","amount":1}',
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error.code, 'CHANNEL_NOT_ALLOWED');
});
test('Content-Type salah, tidak ada dan multipart mendapat 415', async (t) => {
  const { call } = await setup(t);
  for (const type of ['text/plain', 'application/jsonp', 'multipart/form-data']) {
    const response = await call('/api/transfers', { method: 'POST', headers: { 'Content-Type': type }, body: '{}' });
    assert.equal(response.status, 415);
  }
  assert.equal((await call('/api/transfers', { method: 'POST' })).status, 415);
});
test('semantic validation: blocked, missing, saldo dan limit di service', async (t) => {
  const { post } = await setup(t);
  for (const [to, amount, status, code] of [
    ['1234567891', 1000, 409, 'ACCOUNT_BLOCKED'], ['0000000000', 1000, 404, 'ACCOUNT_NOT_FOUND'],
    ['1234567890', 2000000, 409, 'INSUFFICIENT_FUNDS'], ['1234567890', 25000001, 409, 'LIMIT_EXCEEDED'],
  ]) {
    const response = await post({ to, amount });
    assert.equal(response.status, status);
    assert.equal((await response.json()).error.code, code);
  }
});
test('sintaks invalid berhenti sebelum repository dipanggil', async (t) => {
  let calls = 0;
  const { post } = await setup(t, { repository: { async findTarget() { calls++; } } });
  assert.equal((await post({ to: '1234567890', amount: -1 })).status, 400);
  assert.equal(calls, 0);
});
test('query sort allowlist dan paging memberi hasil serta menolak parameter ganda', async (t) => {
  const { call } = await setup(t);
  const result = await (await call('/api/transactions?sort=amount&page=1&size=2')).json();
  assert.deepEqual(result.data.map((row) => row.amount), [125000, 250000]);
  for (const query of ['sort=toString', 'sort=__proto__', 'sort=amount&sort=date',
    'page=0', 'size=101', 'page=1&page=2', 'page=1e0', 'size=']) {
    assert.equal((await call('/api/transactions?' + query)).status, 400, query);
  }
});
test('body parser JSON rusak menghasilkan 400, bukan 500', async (t) => {
  const { call } = await setup(t);
  const response = await call('/api/transfers', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken',
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, 'VALIDATION_ERROR');
});
test('limit transfer 10kb tetap berlaku sebelum parser umum 100kb', async (t) => {
  const { post, call } = await setup(t);
  assert.equal((await post({ to: '1234567890', amount: 1, note: 'x'.repeat(11000) })).status, 413);
  const general = await call('/api/echo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'x'.repeat(90000) }),
  });
  assert.equal(general.status, 200);
  assert.equal((await general.json()).bodyType, 'object');
});
test('body chunked tanpa Content-Length tetap dibatasi', async (t) => {
  const { base } = await setup(t);
  const result = await new Promise((resolve, reject) => {
    const req = request(base + '/api/transfers', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Transfer-Encoding': 'chunked' },
    }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.write('{"note":"' + 'x'.repeat(6000));
    req.end('x'.repeat(6000) + '"}');
  });
  assert.equal(result.status, 413);
  assert.equal(JSON.parse(result.body).error.code, 'BODY_TOO_LARGE');
});
test('charset, encoding dan parameterLimit mempertahankan status parser', async (t) => {
  const { call } = await setup(t);
  for (const headers of [
    { 'Content-Type': 'application/json; charset=iso-8859-1' },
    { 'Content-Type': 'application/json', 'Content-Encoding': 'unsupported' },
  ]) assert.equal((await call('/api/transfers', { method: 'POST', headers, body: '{}' })).status, 415);
  const response = await call('/api/transfers', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: Array.from({ length: 21 }, (_, i) => `field${i}=x`).join('&'),
  });
  assert.equal(response.status, 413);
  assert.equal((await response.json()).error.code, 'TOO_MANY_PARAMETERS');
});
test('built-in raw dan text parser menghasilkan tipe yang berbeda', async (t) => {
  const { call } = await setup(t);
  const text = await call('/examples/body/text', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'José' });
  assert.deepEqual(await text.json(), { bodyType: 'string', bytes: 5 });
  const raw = await call('/examples/body/raw', {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: new Uint8Array([1, 2, 3]),
  });
  assert.deepEqual(await raw.json(), { bodyType: 'Buffer', bytes: 3 });
});
test('middleware scope, next route dan next router meneruskan ke tujuan benar', async (t) => {
  const { call } = await setup(t);
  assert.deepEqual((await (await call('/examples/flow')).json()).trace, ['path-prefix', 'router', 'route', 'handler']);
  assert.equal((await (await call('/examples/skip-route/1')).json()).handler, 'normal');
  assert.equal((await (await call('/examples/skip-route/0')).json()).handler, 'fallback');
  assert.equal((await call('/examples/skip-router')).status, 401);
  assert.equal((await (await call('/examples/skip-router', { headers: { 'X-Demo': 'yes' } })).json()).handler, 'child-router');
});
test('throw sync, rejected promise dan callback next(error) mencapai centralized handler', async (t) => {
  const { call } = await setup(t);
  for (const [path, status] of [['sync', 409], ['async', 503], ['callback', 503]]) {
    const response = await call('/examples/errors/' + path);
    assert.equal(response.status, status);
    const body = await response.json();
    assert.equal(body.error.requestId, response.headers.get('x-request-id'));
    assert.equal(typeof body.error.message, 'string');
  }
});
test('bug internal memberi 500 umum, detail hanya di log server', async (t) => {
  const { call, errors } = await setup(t);
  const response = await call('/examples/errors/internal');
  assert.equal(response.status, 500);
  const text = await response.text();
  assert.equal(JSON.parse(text).error.code, 'INTERNAL_ERROR');
  assert.doesNotMatch(text, /TypeError|Demo internal|file:|stack/);
  assert.match(errors[0].stack, /TypeError/);
});
test('404 dan status demo memakai kontrak error yang sama', async (t) => {
  const { call } = await setup(t);
  for (const status of [401, 403, 409, 429]) {
    const response = await call('/examples/errors/status/' + status);
    assert.equal(response.status, status);
    assert.equal((await response.json()).error.requestId, response.headers.get('x-request-id'));
  }
  assert.equal((await call('/not-found')).status, 404);
});
test('request logger tidak menyimpan rekening, body, query, header atau unmatched path mentah', async (t) => {
  const { post, call, logs } = await setup(t);
  await (await post({ to: '1234567890', amount: 1000, note: 'SECRET_NOTE', pin: 'SECRET_PIN' })).text();
  await (await call('/health?token=SECRET_QUERY', { headers: { Authorization: 'Bearer SECRET_AUTH' } })).text();
  await (await call('/SECRET_PATH')).text();
  const recorded = JSON.stringify(logs);
  assert.doesNotMatch(recorded, /1234567890|SECRET_/);
  assert.ok(logs.some((entry) => entry.route === 'UNMATCHED' && entry.status === 404));
});
test('halaman form dan script static tersedia, contoh dapat dimatikan', async (t) => {
  const { call } = await setup(t, { enableExamples: false });
  assert.match(await (await call('/')).text(), /id="transfer"/);
  assert.match(await (await call('/assets/form.js')).text(), /textContent/);
  assert.equal((await call('/examples/flow')).status, 404);
  assert.equal((await call('/assets/.env')).status, 404);
});
test('headers yang sudah dikirim didelegasikan, bukan kirim response kedua', () => {
  const error = new Error('already sent');
  let forwarded;
  errorHandler({})(error, {}, { headersSent: true }, (value) => { forwarded = value; });
  assert.equal(forwarded, error);
});
test('rule dan query helper menolak coercion serta key prototype', () => {
  assert.equal(transferRules.to(1234567890), false);
  assert.equal(transferRules.amount('250000'), false);
  assert.throws(() => parseSort('toString'));
  assert.throws(() => parseSort(['amount']));
  assert.deepEqual(parsePaging({}), { page: 1, size: 20 });
  assert.equal(loadConfig({}).port, 3028);
  assert.throws(() => loadConfig({ PORT: '65536' }));
});
