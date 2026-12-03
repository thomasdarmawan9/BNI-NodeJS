import { fixture } from "../src/fixture.js";
export async function seedSqlite(s, m) {
  const f = fixture();
  await s.transaction(async (transaction) => {
    const o = { transaction, validate: true };
    for (const r of f.branches) await m.Branch.create(r, o);
    for (const r of f.customers)
      await m.Customer.create({ ...r, createdAt: new Date(r.createdAt) }, o);
    for (const r of f.accounts) await m.Account.create(r, o);
    for (const r of f.transactions)
      await m.Transaction.create({ ...r, txnAt: new Date(r.txnAt) }, o);
    await m.Seller.create({ id: 1, name: "Seller Latihan" }, o);
    for (const r of f.products) await m.Product.create(r, o);
    const rows = [
      ["Toko Contoh A", "PAID", "150000.00"],
      ["Toko Contoh B", "NEW", "50000.00"],
      ["Toko Contoh C", "PAID", "75000.00"],
    ];
    for (const [customerName, status, totalAmount] of rows)
      await m.Order.create({ customerName, status, totalAmount }, o);
    for (const [orderId, productName, quantity, unitPrice] of [
      [1, "Buku", 2, "50000.00"],
      [1, "Tas", 1, "50000.00"],
      [2, "Buku", 1, "50000.00"],
      [3, "Koper", 1, "75000.00"],
    ])
      await m.Item.create({ orderId, productName, quantity, unitPrice }, o);
  });
}
