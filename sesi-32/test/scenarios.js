import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  QueryTypes,
  Op,
  ValidationError,
  OptimisticLockError,
  UniqueConstraintError,
} from "sequelize";
import { listen } from "../src/runtime.js";
import { normalize } from "../src/errors.js";
import { money } from "../src/validation.js";
export async function exercise(r) {
  const h = await listen(r.app),
    m = r.models,
    s = r.service;
  const request = async (path, method = "GET", body, status = 200) => {
    const res = await fetch(h.url + path, {
      method,
      headers: { "content-type": "application/json" },
      ...(body !== undefined
        ? { body: typeof body === "string" ? body : JSON.stringify(body) }
        : {}),
    });
    const text = await res.text(),
      data = text ? JSON.parse(text) : null;
    assert.equal(res.status, status, JSON.stringify(data));
    return data;
  };
  let ownId;
  try {
    const first = await request("/api/customers?pageSize=1");
    assert.equal(first.total, 3);
    assert.equal(first.data.length, 1);
    const inner = await request("/api/customers?hasAccounts=true");
    assert.equal(inner.total, 2);
    const relation = await request("/api/customers/1");
    assert.equal(relation.profile.address, "Jakarta");
    assert.equal(relation.accounts.length, 2);
    assert.equal(relation.products.length, 2);
    assert.equal(relation.accounts[0].transactions[0].amount, "14550000.00");
    assert.equal((await request("/api/customers/3")).profile, null);
    await request("/api/customers?sort=DROP_TABLE", "GET", undefined, 400);
    await request("/api/customers?pageSize=51", "GET", undefined, 400);
    await request("/api/customers/99999", "GET", undefined, 404);
    await request("/api/customers/abc", "GET", undefined, 400);
    assert.equal(
      (await request("/api/customers?q=" + encodeURIComponent("' OR 1=1 --")))
        .total,
      0,
    );
    const body = {
      fullName: "Uji ORM",
      email: randomUUID() + "@uji.test",
      dailyLimit: 2000000,
    };
    const created = await request("/api/customers", "POST", body, 201);
    ownId = created.id;
    assert.equal(
      (await request("/api/customers", "POST", body, 409)).error.code,
      "DUPLICATE",
    );
    await request(
      "/api/customers",
      "POST",
      { ...body, email: "bukan-email" },
      400,
    );
    await request("/api/customers", "POST", { ...body, dailyLimit: -1 }, 400);
    await request(
      "/api/customers",
      "POST",
      { ...body, dailyLimit: 100000001 },
      400,
    );
    await request(
      "/api/customers",
      "POST",
      { ...body, fullName: "Ab", dailyLimit: 80000000 },
      400,
    );
    await request("/api/customers", "POST", { ...body, id: 999 }, 400);
    await request("/api/customers", "POST", '{"invalid":', 400);
    await request("/api/customers/" + ownId, "PUT", {
      ...body,
      fullName: "Nama Diubah",
    });
    assert.equal(
      (await request("/api/customers/" + ownId)).fullName,
      "Nama Diubah",
    );
    await request("/api/customers/" + ownId, "DELETE", undefined, 204);
    ownId = null;
    assert.equal(
      (await request("/api/customers/1", "DELETE", undefined, 409)).error.code,
      "RELATION_CONFLICT",
    );
    await assert.rejects(
      m.Profile.create({ customerId: 1, address: "Profil kedua" }),
      UniqueConstraintError,
    );
    const count = await m.Customer.count();
    await assert.rejects(
      m.Customer.bulkCreate(
        [
          { ...body, email: randomUUID() + "@uji.test" },
          { ...body, email: "bad" },
        ],
        { validate: true },
      ),
    );
    assert.equal(await m.Customer.count(), count);
    const c = await m.Customer.findByPk(1),
      p = await m.Product.findByPk(1);
    assert.equal(await c.countAccounts(), 2);
    assert.ok(await c.hasProduct(p.id));
    // Alias field eksplisit: kirim PK ke mixin hasProduct, bukan instance.where() uppercase.
    await request(
      "/api/customers/3/products/1",
      "POST",
      { status: "AKTIF" },
      201,
    );
    await request(
      "/api/customers/3/products/1",
      "POST",
      { status: "NONAKTIF" },
      201,
    );
    assert.equal(
      await m.CustomerProduct.count({ where: { customerId: 3, productId: 1 } }),
      1,
    );
    const subscribed = (await request("/api/customers/3")).products[0];
    assert.equal(subscribed.CustomerProduct.status, "NONAKTIF");
    await request("/api/customers/3/products/1", "DELETE", undefined, 204);
    assert.equal(
      await m.CustomerProduct.count({ where: { customerId: 3 } }),
      0,
    );
    await request("/api/customers/9999/products/1", "POST", {}, 404);
    const hidden = await m.Customer.findByPk(1, {
      include: [
        { model: m.Product, as: "products", through: { attributes: [] } },
      ],
    });
    assert.ok(!hidden.products[0].toJSON().CustomerProduct);
    const separate = await m.Customer.findAll({
      include: [{ model: m.Account, as: "accounts", separate: true }],
      order: [["id", "ASC"]],
    });
    assert.equal(separate[0].accounts.length, 2);
    const cursor = await request("/api/customers-cursor?pageSize=2");
    assert.equal(cursor.data.length, 2);
    assert.ok(cursor.nextCursor);
    const next = await request(
      "/api/customers-cursor?pageSize=2&cursor=" + cursor.nextCursor,
    );
    assert.equal(next.data.length, 1);
    assert.equal(next.nextCursor, null);
    assert.equal(
      new Set([...cursor.data, ...next.data].map((c) => c.id)).size,
      3,
    );
    const queries = await request("/api/examples/n-plus-one");
    assert.equal(queries.lazyQueries, 4);
    assert.equal(queries.eagerQueries, 1);
    const tx = await request(
      "/api/accounts/1/transactions?from=2026-03-01&to=2026-03-31",
    );
    assert.equal(tx.total, 1);
    await request(
      "/api/accounts/1/transactions?from=2026-02-30",
      "GET",
      undefined,
      400,
    );
    await request(
      "/api/accounts/1/transactions?from=2026-99-99",
      "GET",
      undefined,
      400,
    );
    assert.equal(
      (await request("/api/reports/balances?minimum=1000000.00")).length,
      2,
    );
    await request(
      "/api/reports/balances?minimum=" + encodeURIComponent("0 OR 1=1"),
      "GET",
      undefined,
      400,
    );
    const snapshots = async () =>
      JSON.stringify(
        (await m.Account.findAll({ order: [["id", "ASC"]] })).map((a) => ({
          ...a.toJSON(),
          balance: money(a.balance),
        })),
      );
    const initial = await snapshots(),
      txnCount = await m.Transaction.count();
    for (const point of ["afterDebit", "afterFirstMutation"]) {
      await assert.rejects(
        s.transfer(
          { fromAccountId: 1, toAccountId: 2, amount: "250000.00" },
          {
            [point]: () => {
              throw new Error("Rollback ORM");
            },
          },
        ),
        /Rollback ORM/,
      );
      assert.equal(await snapshots(), initial);
      assert.equal(await m.Transaction.count(), txnCount);
    }
    const beforeNotes = await m.Note.count();
    await s.unmanagedRollback();
    assert.equal(await m.Note.count(), beforeNotes);
    const transfer = await request(
      "/api/transfers",
      "POST",
      { fromAccountId: 1, toAccountId: 2, amount: "250000.00" },
      201,
    );
    assert.equal(transfer.amount, "250000.00");
    assert.equal(
      await m.Transaction.count({
        where: { refNo: { [Op.like]: transfer.refNo + "%" } },
      }),
      2,
    );
    for (const value of ["0", "-1", "1.001"])
      await request(
        "/api/transfers",
        "POST",
        { fromAccountId: 1, toAccountId: 2, amount: value },
        400,
      );
    await request(
      "/api/transfers",
      "POST",
      { fromAccountId: 1, toAccountId: 1, amount: "1" },
      400,
    );
    await request(
      "/api/transfers",
      "POST",
      { fromAccountId: 1, toAccountId: 99, amount: "1" },
      404,
    );
    assert.equal(
      (
        await request(
          "/api/transfers",
          "POST",
          { fromAccountId: 1, toAccountId: 3, amount: "1" },
          409,
        )
      ).error.code,
      "ACCOUNT_BLOCKED",
    );
    await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        s.transfer({
          fromAccountId: i % 2 ? 2 : 1,
          toAccountId: i % 2 ? 1 : 2,
          amount: "1.25",
        }),
      ),
    );
    const from = await m.Account.findByPk(1),
      a = money(from.balance),
      to = await m.Account.findByPk(2),
      b = money(to.balance);
    const racing = await Promise.allSettled(
      [1, 2].map(() =>
        s.transfer({ fromAccountId: 1, toAccountId: 2, amount: a }),
      ),
    );
    assert.equal(racing.filter((x) => x.status === "fulfilled").length, 1);
    assert.equal(
      racing.find((x) => x.status === "rejected").reason.code,
      "INSUFFICIENT_BALANCE",
    );
    await s.transfer({ fromAccountId: 2, toAccountId: 1, amount: a });
    assert.equal(money((await m.Account.findByPk(1)).balance), a);
    assert.equal(money((await m.Account.findByPk(2)).balance), b);
    const stale = await m.Note.findByPk(1),
      fresh = await m.Note.findByPk(1);
    fresh.text = "Perubahan pertama";
    await fresh.save();
    stale.text = "Versi lama";
    await assert.rejects(stale.save(), OptimisticLockError);
    assert.equal(normalize(new OptimisticLockError()).code, "VERSION_CONFLICT");
    await request(
      "/api/notes/1",
      "PUT",
      { text: "Usang", version: stale.version },
      409,
    );
    await request("/api/notes/1", "PUT", {
      text: "Versi baru",
      version: fresh.version,
    });
    if (r.sequelize.getDialect() === "oracle") {
      const [precise] = await r.sequelize.query(
        'SELECT CAST(1234567890123.45 AS NUMBER(15,2)) AS "amount" FROM dual',
        { type: QueryTypes.SELECT },
      );
      assert.equal(precise.amount, "1234567890123.45");
      // SELECT model juga harus menjaga DECIMAL sebagai string, bukan Number.
      const t = await r.sequelize.transaction();
      try {
        await r.sequelize.query(
          "UPDATE \"S32_ACCOUNTS\" SET \"BALANCE\"=TO_NUMBER($value, '9999999999990D00', 'NLS_NUMERIC_CHARACTERS=''.,''') WHERE \"ID\"=3",
          { bind: { value: "1234567890123.45" }, transaction: t },
        );
        assert.equal(
          (await m.Account.findByPk(3, { transaction: t })).balance,
          "1234567890123.45",
        );
      } finally {
        await t.rollback();
      }
    }
    console.log(
      "Sesi 32 " +
        r.sequelize.getDialect() +
        ": relasi, mixin, distinct, cursor, validasi, rollback, concurrency, optimistic lock lulus",
    );
  } finally {
    if (ownId) await m.Customer.destroy({ where: { id: ownId } });
    await h.close();
  }
}
