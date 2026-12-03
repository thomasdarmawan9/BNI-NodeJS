import oracledb from 'oracledb';
import { randomUUID } from 'node:crypto';

export async function runCrud(db) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const cif = `CIF-DEMO-${suffix}`;
  const execute = (connection, sql, binds) => connection.execute(sql, binds, { autoCommit: false });
  let id, removed = false;
  const results = [];
  try {
    const inserted = await db.transaction(async (connection) => {
      const result = await execute(connection, `INSERT INTO customers (cif_no, full_name, email, phone, segment, branch_id)
        VALUES (:cif, :name, :email, :phone, :segment, (SELECT branch_id FROM branches WHERE branch_code = :branch))
        RETURNING customer_id INTO :id`, {
        cif, name: 'Toko Demo Contoh', email: `${suffix}@example.test`, phone: '0800000099', segment: 'UMKM', branch: 'KCP-SIM-01',
        id: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
      });
      return { rowsAffected: result.rowsAffected, id: Number(result.outBinds.id[0]) };
    });
    id = inserted.id;
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('RETURNING id tidak valid');
    results.push({ operation: 'INSERT', ...inserted });
    const updated = await db.transaction((connection) => execute(connection,
      'UPDATE customers SET phone = :phone, email = :email WHERE customer_id = :id AND cif_no = :cif',
      { phone: '0800000100', email: `updated-${suffix}@example.test`, id, cif }));
    results.push({ operation: 'UPDATE', rowsAffected: updated.rowsAffected });
    for (let index = 0; index < 2; index++) {
      const result = await db.transaction((connection) => execute(connection,
        'DELETE FROM customers WHERE customer_id = :id AND cif_no = :cif', { id, cif }));
      results.push({ operation: 'DELETE', rowsAffected: result.rowsAffected });
      removed = true;
    }
    return results;
  } finally {
    // Bersihkan hanya record yang dibuat skrip ini jika langkah setelah INSERT gagal.
    if (id && !removed) await db.transaction((connection) => execute(connection,
      'DELETE FROM customers WHERE customer_id = :id AND cif_no = :cif', { id, cif }));
  }
}
