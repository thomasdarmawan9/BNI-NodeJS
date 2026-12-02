import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { saveJson, safePath, createWriteQueue } from '../src/lib/files.js';
import { LineSplitter } from '../src/lib/line-splitter.js';
import { totalMutasi } from '../src/lib/csv.js';
import { createStore } from '../src/store.js';
import { loadConfig } from '../src/config.js';

async function temp(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'bni-sesi26-test-'));
  t.after(async () => {
    assert.ok(path.resolve(dir).startsWith(path.join(tmpdir(), 'bni-sesi26-test-')));
    await rm(dir, { recursive: true, force: true });
  });
  return dir;
}
async function lines(chunks, options) {
  const result = [];
  await pipeline(Readable.from(chunks), new LineSplitter(options), async (source) => {
    for await (const line of source) result.push(line);
  });
  return result;
}
async function total(text) {
  let output = '';
  await pipeline(Readable.from([Buffer.from(text)]), new LineSplitter(), totalMutasi,
    new Writable({ write(chunk, enc, done) { output += chunk; done(); } }));
  return output;
}

test('safePath menolak parent, sibling-prefix, absolute escape dan root sendiri', () => {
  const root = path.resolve('statements');
  assert.equal(safePath(root, 'a.csv'), path.join(root, 'a.csv'));
  for (const value of ['../.env', '../statements-evil/x', root, '', '\0']) {
    assert.throws(() => safePath(root, value), /INVALID_PATH/);
  }
});
test('saveJson mengganti data lengkap dan membersihkan file temp', async (t) => {
  const dir = await temp(t);
  const file = path.join(dir, 'data.json');
  await saveJson(file, [{ id: 1 }]);
  await saveJson(file, [{ id: 2 }]);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), [{ id: 2 }]);
  assert.deepEqual(await readdir(dir), ['data.json']);
});
test('kegagalan rename tidak meninggalkan file temp', async (t) => {
  const dir = await temp(t);
  const target = path.join(dir, 'directory');
  await mkdir(target);
  await assert.rejects(saveJson(target, []));
  assert.deepEqual(await readdir(dir), ['directory']);
});
test('queue meneruskan error task lalu tetap menjalankan task berikut', async () => {
  const enqueue = createWriteQueue();
  const first = enqueue(() => { throw new Error('FIRST_FAILED'); });
  const second = enqueue(() => 42);
  await assert.rejects(first, /FIRST_FAILED/);
  assert.equal(await second, 42);
});
test('30 read-modify-write concurrent tidak kehilangan update', async (t) => {
  const store = await createStore(await temp(t));
  await Promise.all(Array.from({ length: 30 }, (_, i) => store.addRecord(`Record ${i}`)));
  const data = await store.readRecords();
  assert.equal(data.length, 30);
  assert.equal(new Set(data.map((r) => r.id)).size, 30);
});
test('JSON rusak tidak ditimpa saat startup', async (t) => {
  const dir = await temp(t);
  await writeFile(path.join(dir, 'records.json'), '{broken');
  await assert.rejects(createStore(dir), SyntaxError);
  assert.equal(await readFile(path.join(dir, 'records.json'), 'utf8'), '{broken');
});
test('splitter menjaga UTF-8 per byte, CRLF, blank line, dan baris terakhir tanpa newline', async () => {
  const bytes = Buffer.from('José\r\n\r\nakhir');
  assert.deepEqual(await lines(Array.from(bytes, (byte) => Buffer.from([byte]))), ['José', 'akhir']);
});
test('splitter menolak satu baris terlalu panjang', async () => {
  await assert.rejects(lines([Buffer.from('123456')], { maxLineLength: 5 }), /LINE_TOO_LONG/);
});
test('total CSV menangani header, BOM, dan integer negatif', async () => {
  assert.equal(await total('\uFEFFrefNo,amount,description\r\nT1,500000,José\r\nT2,-125000,Debit\r\nT3,250000,Kredit'), 'TOTAL,625000\n');
});
test('CSV kosong, nominal kosong, desimal, overflow dan header salah menghentikan pipeline', async () => {
  for (const csv of ['', 'salah\n', ...['', '1.5', 'abc', '9007199254740992'].map((n) =>
    `refNo,amount,description\nT1,${n},test\n`)]) {
    await assert.rejects(total(csv));
  }
  await assert.rejects(total('refNo,amount,description\nT1,9007199254740991,a\nT2,1,b'), /INVALID_AMOUNT/);
});
test('pipeline meneruskan error source dan menutup destination', async () => {
  const source = new Readable({ read() { this.destroy(new Error('SOURCE_FAILED')); } });
  const sink = new Writable({ write(chunk, enc, done) { done(); } });
  await assert.rejects(pipeline(source, new LineSplitter(), sink), /SOURCE_FAILED/);
  assert.equal(sink.destroyed, true);
});
test('konfigurasi server menolak port dan batas body tidak valid', () => {
  assert.equal(loadConfig({}).port, 3000);
  assert.throws(() => loadConfig({ PORT: '-1' }), /PORT/);
  assert.throws(() => loadConfig({ MAX_BODY_BYTES: 'abc' }), /MAX_BODY_BYTES/);
});
