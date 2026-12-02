import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';

async function setup(t, options = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), 'bni-sesi26-http-'));
  const server = await createApp({ dataDir: dir, logger: { error() {} }, ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    assert.ok(path.resolve(dir).startsWith(path.join(tmpdir(), 'bni-sesi26-http-')));
    await rm(dir, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (route, value) => fetch(base + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(value),
  });
  return { base, post, dir, server };
}

test('health, 404, 405 dan Allow header', async (t) => {
  const { base } = await setup(t);
  const health = await fetch(base + '/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok', session: 26 });
  assert.equal((await fetch(base + '/missing')).status, 404);
  const response = await fetch(base + '/health', { method: 'DELETE' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET');
});
test('log disimpan setelah validasi dengan rekening masked dan field terbatas', async (t) => {
  const { base, post, dir } = await setup(t);
  const response = await post('/logs', {
    action: 'TRANSFER', accountNo: '1234567890', pin: 'FAKE_PIN', token: 'FAKE_TOKEN', requestId: 'client-id',
  });
  assert.equal(response.status, 201);
  const { requestId } = await response.json();
  assert.notEqual(requestId, 'client-id');
  const text = await readFile(path.join(dir, 'audit.log'), 'utf8');
  const entry = JSON.parse(text);
  assert.equal(entry.account, '******7890');
  assert.deepEqual(Object.keys(entry), ['time', 'requestId', 'action', 'account']);
  assert.doesNotMatch(text, /1234567890|FAKE_PIN|FAKE_TOKEN/);
  const logs = await fetch(base + '/logs');
  assert.match(logs.headers.get('content-type'), /ndjson/);
  assert.equal(await logs.text(), text);
});
test('body null, array, action salah dan rekening salah mendapat 400', async (t) => {
  const { post } = await setup(t);
  for (const body of [null, [], 1, { action: 'INVALID', accountNo: '1234567890' },
    { action: 'TRANSFER', accountNo: '123' }]) {
    assert.equal((await post('/logs', body)).status, 400);
  }
});
test('JSON rusak dan media type salah mendapat 400 dan 415', async (t) => {
  const { base } = await setup(t);
  const invalid = await fetch(base + '/logs', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken',
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { error: { code: 'INVALID_JSON' } });
  for (const type of ['text/plain', 'application/jsonp']) {
    assert.equal((await fetch(base + '/logs', {
      method: 'POST', headers: { 'Content-Type': type }, body: '{}',
    })).status, 415);
  }
});
test('body besar dengan Content-Length mendapat JSON 413', async (t) => {
  const { base } = await setup(t, { maxBodyBytes: 100 });
  const response = await fetch(base + '/logs', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ x: 'a'.repeat(200) }),
  });
  assert.equal(response.status, 413);
  assert.deepEqual(await response.json(), { error: { code: 'BODY_TOO_LARGE' } });
});
test('body chunked tanpa Content-Length tetap dibatasi dan mendapat 413', async (t) => {
  const { base } = await setup(t, { maxBodyBytes: 100 });
  const result = await new Promise((resolve, reject) => {
    const req = request(base + '/logs', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Transfer-Encoding': 'chunked' },
    }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.write('a'.repeat(70));
    req.write('b'.repeat(70));
    req.end();
  });
  assert.equal(result.status, 413);
  assert.equal(JSON.parse(result.body).error.code, 'BODY_TOO_LARGE');
});
test('Content-Length response memakai byte UTF-8 dan record bertahan saat restart', async (t) => {
  const { base, post, dir } = await setup(t);
  const response = await post('/records', { title: 'José' });
  const text = await response.text();
  assert.equal(response.status, 201);
  assert.equal(Number(response.headers.get('content-length')), Buffer.byteLength(text));
  const second = await createApp({ dataDir: dir });
  second.listen(0, '127.0.0.1');
  await once(second, 'listening');
  try {
    const persisted = await fetch(`http://127.0.0.1:${second.address().port}/records`);
    assert.equal((await persisted.json()).data[0].title, 'José');
  } finally { await new Promise((resolve) => second.close(resolve)); }
  assert.equal((await (await fetch(base + '/records')).json()).data.length, 1);
});
test('20 POST records concurrent tetap lengkap', async (t) => {
  const { base, post } = await setup(t);
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => post('/records', { title: `R${i}` })));
  assert.ok(results.every((r) => r.status === 201));
  const records = await (await fetch(base + '/records')).json();
  assert.equal(records.data.length, 20);
  assert.equal((await post('/records', { title: ' ' })).status, 400);
});
test('download CSV, query tidak valid dan month tidak tersedia', async (t) => {
  const { base } = await setup(t);
  const response = await fetch(base + '/accounts/statement?month=2026-11');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition'), /statement-2026-11.csv/);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.length, Number(response.headers.get('content-length')));
  assert.match(bytes.toString('utf8'), /José/);
  for (const query of ['', '?month=2026-13', '?month=../../.env']) {
    assert.equal((await fetch(base + '/accounts/statement' + query)).status, 400);
  }
  assert.equal((await fetch(base + '/accounts/statement?month=2026-10')).status, 404);
});
test('kesalahan internal menjadi 500 tanpa detail file atau stack trace', async (t) => {
  const { base, dir } = await setup(t);
  const { writeFile } = await import('node:fs/promises');
  await writeFile(path.join(dir, 'records.json'), '{broken');
  const response = await fetch(base + '/records');
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: { code: 'INTERNAL_ERROR' } });
});
