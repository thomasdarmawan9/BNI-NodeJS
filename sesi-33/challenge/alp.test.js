import test from "node:test";
import assert from "node:assert/strict";
import { runtime } from "../src/runtime.js";
const r = await runtime({ layer: "orm" });
test.after(() => r.repo.close());
test("Model dan relasi dua arah", () => {
  assert.ok(r.repo.models.Order.associations.items);
  assert.ok(r.repo.models.Item.associations.order);
});
test("Daftar dan total", async () => {
  assert.equal((await r.repo.orders({ page: 1, pageSize: 10 })).total, 3);
});
test("Pagination berbeda", async () => {
  const a = await r.repo.orders({ page: 1, pageSize: 1 }),
    b = await r.repo.orders({ page: 2, pageSize: 1 });
  assert.notEqual(a.data[0].id, b.data[0].id);
});
test("Filter status", async () => {
  const p = await r.repo.orders({ page: 1, pageSize: 10, status: "PAID" });
  assert.equal(p.total, 2);
});
test("Detail 200/404", async () => {
  assert.equal((await r.repo.order(1)).customerName, "Toko Contoh A");
  await assert.rejects(r.repo.order(99999), { code: "NOT_FOUND" });
});
test("Anak dan uang", async () => {
  const p = await r.repo.orderItems(1);
  assert.equal(p.data.length, 2);
  assert.equal(p.data[0].unitPrice, "50000.00");
  await assert.rejects(r.repo.orderItems(99999), { code: "NOT_FOUND" });
});
