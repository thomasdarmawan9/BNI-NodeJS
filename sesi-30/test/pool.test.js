import test from 'node:test';
import assert from 'node:assert/strict';
import { createOracleDatabase } from '../src/db/oracle.js';
import { loadConfig } from '../src/config.js';
import { splitSql, confirmLab } from '../scripts/sql-files.js';
import { fixture } from '../fixtures/data.js';

const config = { db: { user: 'BNI_LAB', password: 'test-only', connectString: 'localhost/FREEPDB1', poolMin: 1, poolMax: 5, queueTimeout: 100, callTimeout: 500 } };
function fake() {
  const calls = [];
  const connection = {
    async execute(sql, binds, options) { calls.push(['execute', sql, binds, options]); return { rows: [{ VALUE: '1' }] }; },
    async close() { calls.push(['close']); }, async commit() { calls.push(['commit']); }, async rollback() { calls.push(['rollback']); },
  };
  const pool = { connectionsOpen: 1, connectionsInUse: 0, poolMax: 5,
    async getConnection() { calls.push(['getConnection']); return connection; }, async close() { calls.push(['pool.close']); } };
  const driver = { NUMBER: 2010, OUT_FORMAT_OBJECT: 4002, async createPool(options) { calls.push(['createPool', options]); return pool; } };
  return { calls, connection, pool, driver };
}
test('initPool tunggal, fail fast meminjam dan menutup koneksi sebelum siap', async () => {
  const f = fake(), db = createOracleDatabase(config, f.driver);
  await Promise.all([db.initPool(), db.initPool()]);
  assert.deepEqual(f.calls.map((row) => row[0]), ['createPool', 'getConnection', 'close']);
  assert.deepEqual(f.driver.fetchAsString, [f.driver.NUMBER]);
  assert.deepEqual(db.poolStatus(), { open: 1, inUse: 0, max: 5 });
  await db.closePool();
});
test('password gagal saat startup menutup pool yang belum berhasil diinisialisasi', async () => {
  const f = fake();
  f.pool.getConnection = async () => { throw Object.assign(new Error('login failed'), { code: 'ORA-01017' }); };
  const db = createOracleDatabase(config, f.driver);
  await assert.rejects(db.initPool(), { code: 'ORA-01017' });
  assert.ok(f.calls.some((row) => row[0] === 'pool.close'));
  assert.equal(db.poolStatus(), null);
});
test('query selalu mengembalikan koneksi ketika execute gagal', async () => {
  const f = fake(), db = createOracleDatabase(config, f.driver);
  await db.initPool(); f.calls.length = 0;
  f.connection.execute = async () => { throw new Error('QUERY_FAILED'); };
  await assert.rejects(db.query('SELECT 1 FROM dual'), /QUERY_FAILED/);
  assert.deepEqual(f.calls.map((row) => row[0]), ['getConnection', 'close']);
  assert.equal(f.connection.callTimeout, 500);
  await db.closePool();
});
test('query menjaga SQL dan bind tetap terpisah', async () => {
  const f = fake(), db = createOracleDatabase(config, f.driver);
  await db.initPool();
  const payload = "' OR '1'='1";
  await db.query('SELECT cif_no FROM customers WHERE cif_no = :cif', { cif: payload });
  const query = f.calls.find((row) => row[0] === 'execute');
  assert.doesNotMatch(query[1], /OR '1'/); assert.equal(query[2].cif, payload);
  await db.closePool();
});
test('transaction commit pada sukses, rollback pada gagal, selalu close', async () => {
  const f = fake(), db = createOracleDatabase(config, f.driver);
  await db.initPool(); f.calls.length = 0;
  assert.equal(await db.transaction(async () => 42), 42);
  assert.deepEqual(f.calls.map((row) => row[0]), ['getConnection', 'commit', 'close']);
  f.calls.length = 0;
  await assert.rejects(db.transaction(async () => { throw new Error('TASK_FAILED'); }), /TASK_FAILED/);
  assert.deepEqual(f.calls.map((row) => row[0]), ['getConnection', 'rollback', 'close']);
  await db.closePool();
});
test('query sebelum initPool ditolak, closePool idempotent', async () => {
  const f = fake(), db = createOracleDatabase(config, f.driver);
  await assert.rejects(db.query('SELECT 1 FROM dual'), { code: 'POOL_NOT_READY' });
  await db.initPool(); await db.closePool(); await db.closePool();
  assert.equal(f.calls.filter((row) => row[0] === 'pool.close').length, 1);
});
test('konfigurasi Oracle wajib lengkap; demo tidak membutuhkan password', () => {
  assert.equal(loadConfig({}, { demo: true }).port, 3030);
  assert.throws(() => loadConfig({}), /DB_USER/);
  assert.throws(() => loadConfig({ DB_USER: 'ALP_DEV', DB_PASSWORD: 'ISI_PASSWORD_ALP_DEV', DB_CONNECT_STRING: 'localhost' }), /DB_PASSWORD/);
  assert.throws(() => loadConfig({ PORT: '-1' }, { demo: true }), /PORT/);
});
test('reset schema membutuhkan konfirmasi eksplisit sebelum koneksi dibuka', () => {
  assert.throws(() => confirmLab(config, []), /confirm/);
  assert.doesNotThrow(() => confirmLab(config, ['--confirm=BNI_LAB']));
  assert.throws(() => confirmLab({ db: { user: 'SYSTEM' } }, ['--confirm=SYSTEM']), /confirm/);
});
test('split SQL menjaga semicolon, apostrophe dan komentar di literal', () => {
  assert.deepEqual(splitSql("-- comment\nSELECT 'a;b''c--d' FROM dual;\nCOMMIT;"), ["SELECT 'a;b''c--d' FROM dual", 'COMMIT']);
  assert.throws(() => splitSql("SELECT 'broken"));
});
test('fixture sesuai hitungan PPT dan transaksi seed menjumlah ke saldo', () => {
  const f = fixture();
  assert.deepEqual([f.branches.length, f.customers.length, f.accounts.length, f.transactions.length], [3, 12, 15, 125]);
  assert.equal(f.customers.filter((row) => row.segment === 'UMKM').length, 6);
  assert.equal(f.accounts.reduce((sum, row) => sum + BigInt(row.balance.replace('.', '')), 0n), 21800000000n);
  for (const row of f.accounts) assert.equal(f.transactions.filter((txn) => txn.accountNo === row.accountNo)
    .reduce((sum, txn) => sum + BigInt(txn.amount.replace('.', '')), 0n), BigInt(row.balance.replace('.', '')));
});
