import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createRuntime } from '../src/runtime.js';
import { createOracleDatabase } from '../src/db/oracle.js';
import { createApp } from '../src/app.js';
import { SQL } from '../src/db/sql.js';
import { runCrud } from '../scripts/crud-steps.js';

const live = process.env.ORACLE_INTEGRATION === '1';
async function runtime(t) {
  const result = await createRuntime();
  t.after(() => result.db.closePool());
  return result;
}
test('Oracle asli: seed 3/12/15/125 dan total saldo 218 juta', { skip: !live }, async (t) => {
  const { db } = await runtime(t);
  const row = (await db.query(SQL.counts)).rows[0];
  assert.deepEqual([row.BRANCHES, row.CUSTOMERS, row.ACCOUNTS, row.TRANSACTIONS].map(Number), [3, 12, 15, 125]);
  assert.equal(row.TOTAL_BALANCE, '218000000.00');
  assert.equal(db.poolStatus().inUse, 0);
});
test('Oracle asli: health SELECT dan endpoint customer/filter memakai pool', { skip: !live }, async (t) => {
  const { db } = await runtime(t);
  const server = createApp({ db }).listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const health = await (await fetch(base + '/health')).json();
  assert.equal(health.db, 'up'); assert.match(health.dbTime, /\+07:00$/);
  const filtered = await (await fetch(base + '/api/customers?segment=UMKM&q=contoh')).json();
  assert.equal(filtered.total, 6);
  assert.equal((await fetch(base + '/api/customers/999')).status, 404);
  assert.equal((await fetch(base + '/api/customers/abc')).status, 400);
});
test('Oracle asli: NUMBER presisi penuh dan bind injection menghasilkan nol baris', { skip: !live }, async (t) => {
  const { db } = await runtime(t);
  const value = (await db.query('SELECT 12345678901234567.89 AS amount FROM dual')).rows[0].AMOUNT;
  assert.equal(value, '12345678901234567.89');
  assert.equal((await db.query('SELECT cif_no FROM customers WHERE cif_no = :cif', { cif: "' OR '1'='1" })).rows.length, 0);
});
test('Oracle asli: CRUD RETURNING/commit menghasilkan rowsAffected 1/1/1/0', { skip: !live }, async (t) => {
  const { db } = await runtime(t);
  const result = await runCrud(db);
  assert.deepEqual(result.map((row) => row.rowsAffected), [1, 1, 1, 0]);
  assert.equal(Number((await db.query(SQL.counts)).rows[0].CUSTOMERS), 12);
});
test('Oracle asli: task gagal di-rollback dan koneksi kembali ke pool', { skip: !live }, async (t) => {
  const { db } = await runtime(t);
  const cif = 'ROLLBACK-' + randomUUID().slice(0, 8);
  await assert.rejects(db.transaction(async (connection) => {
    await connection.execute(`INSERT INTO customers (cif_no, full_name, email, segment, branch_id)
      VALUES (:cif, :name, :email, :segment, (SELECT branch_id FROM branches WHERE branch_code = :branch))`,
      { cif, name: 'Rollback Demo', email: `${cif}@example.test`, segment: 'UMKM', branch: 'KCP-SIM-01' }, { autoCommit: false });
    throw new Error('ROLLBACK_EXPECTED');
  }), /ROLLBACK_EXPECTED/);
  assert.equal(Number((await db.query('SELECT COUNT(*) AS jumlah FROM customers WHERE cif_no = :cif', { cif })).rows[0].JUMLAH), 0);
  assert.equal(db.poolStatus().inUse, 0);
});
test('Oracle asli: password salah gagal saat init, bukan request pertama', { skip: !live }, async (t) => {
  const { config } = await runtime(t);
  const bad = createOracleDatabase({ ...config, db: { ...config.db, password: config.db.password + '-invalid', poolMin: 0 } });
  await assert.rejects(bad.initPool());
  assert.equal(bad.poolStatus(), null);
});
