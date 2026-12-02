import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validateAmount } from '../src/lib/validation.js';
import { formatRupiah, maskAccount } from '../src/lib/format.js';
import { loadConfig } from '../src/config.js';
import { createTransferService } from '../src/services/transfer.js';
import { readJsonCallback } from '../src/lib/read-json.js';

test('nominal valid mencakup batas limit', () => {
  assert.deepEqual(validateAmount(1, 25e6), { ok: true });
  assert.deepEqual(validateAmount(25e6, 25e6), { ok: true });
});
test('string, NaN, Infinity, pecahan, unsafe integer ditolak', () => {
  for (const value of ['500000', NaN, Infinity, 0.5, Number.MAX_SAFE_INTEGER + 1, null]) {
    assert.equal(validateAmount(value, 25e6).code, 'NOT_INTEGER');
  }
});
test('nol, negatif, dan nominal di atas limit mendapat kode tepat', () => {
  assert.equal(validateAmount(0, 25e6).code, 'NOT_POSITIVE');
  assert.equal(validateAmount(-1, 25e6).code, 'NOT_POSITIVE');
  assert.equal(validateAmount(25e6 + 1, 25e6).code, 'OVER_LIMIT');
});
test('konfigurasi fail fast jika env tidak valid', () => {
  assert.equal(loadConfig({}).limit, 25e6);
  assert.equal(loadConfig({ TRANSFER_LIMIT: '1000' }).limit, 1000);
  for (const value of ['', 'abc', '-1', '1.5', 'Infinity']) {
    assert.throws(() => loadConfig({ TRANSFER_LIMIT: value }), /TRANSFER_LIMIT/);
  }
  assert.throws(() => validateAmount(1, NaN), /TRANSFER_LIMIT/);
});
test('format Rupiah dan masking tidak membocorkan rekening utuh', () => {
  assert.match(formatRupiah(500000), /Rp\s*500\.000/);
  assert.equal(maskAccount('1234567890'), '******7890');
  assert.throws(() => maskAccount(1234567890), TypeError);
  assert.throws(() => maskAccount('123'), TypeError);
});
test('transfer menerbitkan success/rejected sinkron dan tidak mengubah input', () => {
  const bus = new EventEmitter();
  const events = [];
  bus.on('error', (error) => { throw error; });
  bus.on('transfer:success', (trx) => events.push(['success', trx]));
  bus.on('transfer:rejected', (trx) => events.push(['rejected', trx]));
  const transfer = createTransferService(bus, 1000);
  const valid = Object.freeze({ refNo: 'TRX-001', amount: 500 });
  assert.equal(transfer(valid), true);
  assert.equal(transfer({ refNo: 'TRX-002', amount: -1 }), false);
  assert.equal(events.length, 2);
  assert.equal(events[1][1].reason, 'NOT_POSITIVE');
  assert.deepEqual(valid, { refNo: 'TRX-001', amount: 500 });
});
test('payload transfer rusak ditolak sebelum event dikirim', () => {
  const transfer = createTransferService(new EventEmitter(), 1000);
  assert.throws(() => transfer(null), TypeError);
  assert.throws(() => transfer({ refNo: '', amount: 1 }), TypeError);
});
test('async listener rejection diteruskan ke error, emit tidak menunggu', async () => {
  const bus = new EventEmitter({ captureRejections: true });
  let observed = false;
  bus.on('error', () => { observed = true; });
  bus.on('notify', async () => { throw new Error('DEMO'); });
  const failure = once(bus, 'error');
  assert.equal(bus.emit('notify'), true);
  assert.equal(observed, false);
  assert.equal((await failure)[0].message, 'DEMO');
  assert.equal(observed, true);
});
test('callback meneruskan error file dan error parse JSON', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'bni-sesi25-test-'));
  t.after(async () => {
    assert.ok(path.resolve(dir).startsWith(path.join(tmpdir(), 'bni-sesi25-test-')));
    await rm(dir, { recursive: true, force: true });
  });
  const readJson = promisify(readJsonCallback);
  await assert.rejects(readJson(path.join(dir, 'missing.json')), { code: 'ENOENT' });
  await writeFile(path.join(dir, 'broken.json'), '{rusak');
  await assert.rejects(readJson(path.join(dir, 'broken.json')), SyntaxError);
  const result = await readJson(new URL('../fixtures/limits.json', import.meta.url));
  assert.equal(result.currency, 'IDR');
});

function run(relative) {
  const result = spawnSync(process.execPath, [path.resolve(import.meta.dirname, '..', relative)], {
    encoding: 'utf8', timeout: 10_000,
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim().split(/\r?\n/);
}
test('event loop mempertahankan A B C D E dan immediate sebelum timer di I/O', () => {
  const lines = run('examples/02-event-loop.mjs');
  assert.deepEqual(lines.filter((line) => /^[A-E]:/.test(line)), [
    'A: sync', 'B: sync selesai', 'C: promise', 'D: microtask', 'E: timer',
  ]);
  assert.ok(lines.indexOf('I/O: immediate') < lines.indexOf('I/O: timer'));
});
test('prioritas nextTick di CJS dan ESM setelah top-level await', () => {
  assert.deepEqual(run('examples/03-nexttick.cjs'), [
    'CJS: sync', 'CJS: nextTick', 'CJS: promise', 'CJS: microtask',
  ]);
  assert.deepEqual(run('examples/03-nexttick.mjs'), [
    'ESM: sync', 'ESM: promise', 'ESM: microtask', 'ESM: nextTick',
  ]);
});
test('CommonJS cache, ESM live binding, dan interop bekerja', () => {
  const output = run('examples/05-modules.js').join('\n');
  assert.match(output, /object yang sama\? true/);
  assert.match(output, /live binding: 1 \| CJS snapshot: 0 \| getter: 1/);
  assert.match(output, /CJS -> ESM: IDR/);
});
test('timeout lokal dan status HTTP gagal ditangani tanpa crash', () => {
  const output = run('examples/07-timeout.js').join('\n');
  assert.match(output, /Timeout mengembalikan null: null/);
  assert.match(output, /HTTP_503/);
});
