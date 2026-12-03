import assert from "node:assert/strict";
import { QueryTypes } from "sequelize";
import { createApp } from "../src/app.js";
import { listen } from "../src/runtime.js";
export async function checkAlp(repo) {
  const s = repo.sequelize,
    m = repo.models;
  assert.ok(m.Order.associations.items);
  assert.ok(m.Item.associations.order);
  const logs = [],
    prior = s.options.logging;
  s.options.logging = (line) => logs.push(line);
  const h = await listen(createApp(repo));
  const get = async (path, status = 200) => {
    const r = await fetch(h.url + "/api/alp/orders" + path);
    const data = await r.json();
    assert.equal(r.status, status);
    return data;
  };
  try {
    const a = await get("?page=1&pageSize=2"),
      b = await get("?page=2&pageSize=2");
    const expected = await s.query(
      'SELECT ORDER_ID AS "id",CUSTOMER_NAME AS "customerName",STATUS AS "status" FROM MKT_ORDERS ORDER BY ORDER_ID',
      { type: QueryTypes.SELECT, logging: false },
    );
    assert.equal(a.total, expected.length);
    assert.deepEqual(
      [...a.data, ...b.data].map((x) => x.id),
      expected.map((x) => Number(x.id)),
    );
    assert.ok(b.data.every((x) => !a.data.some((y) => x.id === y.id)));
    const filtered = await get("?status=PAID");
    assert.equal(
      filtered.total,
      expected.filter((x) => x.status === "PAID").length,
    );
    await get("?status=" + encodeURIComponent("' OR '1'='1"), 400);
    assert.equal((await get("/1")).id, 1);
    await get("/999999", 404);
    await get("/abc", 400);
    const items = await get("/1/items");
    assert.equal(items.data.length, 2);
    assert.ok(
      items.data.every(
        (x) => x.orderId === 1 && /^\d+\.\d{2}$/.test(x.unitPrice),
      ),
    );
    await get("/999999/items", 404);
    assert.ok(
      logs.some((sql) =>
        /FROM\s+["\x60]MKT_ORDERS["\x60]\s+(?:AS\s+)?["\x60]Order["\x60]/i.test(
          sql,
        ),
      ),
      "Daftar harus lewat model dan alias ORM",
    );
    assert.ok(
      logs.some((sql) => /MKT_ORDER_ITEMS/.test(sql)),
      "Relasi anak harus di-query",
    );
    console.log(
      "Lab ALP: 70/70 model dan endpoint; test tim diperiksa oleh cek:lab",
    );
  } finally {
    s.options.logging = prior;
    await h.close();
  }
}
