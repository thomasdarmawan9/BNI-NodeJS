import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createApp } from "../src/app.js";
import { listen } from "../src/runtime.js";
import { cents } from "../src/fixture.js";
export async function exercise(repo) {
  const http = await listen(createApp(repo, { logger: { error: () => {} } }));
  const request = async (path, method = "GET", body, status = 200) => {
    const r = await fetch(http.url + path, {
      method,
      headers: { "content-type": "application/json" },
      ...(body !== undefined
        ? { body: typeof body === "string" ? body : JSON.stringify(body) }
        : {}),
    });
    const text = await r.text(),
      data = text ? JSON.parse(text) : null;
    assert.equal(r.status, status, JSON.stringify(data));
    return data;
  };
  const balance = async () =>
    cents((await repo.account(1)).balance) +
    cents((await repo.account(2)).balance);
  let created, product;
  try {
    assert.equal((await request("/health")).mode, repo.kind);
    assert.equal((await request("/api/branches")).length, 3);
    const page = await request(
      "/api/customers?page=2&pageSize=2&q=contoh&segment=UMKM",
    );
    assert.equal(page.total, 6);
    assert.deepEqual(
      page.data.map((x) => x.fullName),
      ["Dewi Contoh", "Maya Contoh"],
    );
    assert.equal(
      (await request("/api/customers?q=" + encodeURIComponent("' OR 1=1 --")))
        .total,
      0,
    );
    await request("/api/customers?page=0", "GET", undefined, 400);
    await request("/api/customers?sort=full_name", "GET", undefined, 400);
    await request("/api/customers/abc", "GET", undefined, 400);
    await request("/api/customers/999999", "GET", undefined, 404);
    const input = {
      fullName: "Nasabah Uji",
      email: randomUUID() + "@uji.test",
      phone: null,
      segment: "UMKM",
      branchId: 1,
    };
    created = await request("/api/customers", "POST", input, 201);
    assert.match(created.cifNo, /^CIF-SIM-\d+$/);
    const duplicate = await request("/api/customers", "POST", input, 409);
    assert.equal(duplicate.error.code, "DUPLICATE");
    assert.equal(duplicate.error.details[0].field, "email");
    await request("/api/customers", "POST", '{"bad":', 400);
    await request("/api/customers", "POST", { ...input, cifNo: "HACK" }, 400);
    await request("/api/customers/" + created.id, "PUT", {
      ...input,
      fullName: "Nasabah Diubah",
    });
    assert.equal(
      (await request("/api/customers/" + created.id)).fullName,
      "Nasabah Diubah",
    );
    await request("/api/customers/" + created.id, "DELETE", undefined, 204);
    await request("/api/customers/" + created.id, "GET", undefined, 404);
    created = null;
    assert.equal(
      (await request("/api/customers/1", "DELETE", undefined, 409)).error.code,
      "CUSTOMER_HAS_ACCOUNTS",
    );
    assert.equal((await request("/api/customers/1/accounts")).length, 2);
    const ts = await request(
      "/api/accounts/1/transactions?from=2026-03-01&to=2026-03-31&pageSize=50",
    );
    assert.equal(ts.total, 4);
    assert.ok(ts.data.every(t=>t.accountId===1),'accountId mutasi harus number sesuai kontrak');
    assert.deepEqual(
      ts.data.map((t) => t.refNo),
      ["REF-SIM-000096", "REF-SIM-000104", "REF-SIM-000110", "REF-SIM-000112"],
    );
    await request(
      "/api/accounts/1/transactions?from=2026-02-30",
      "GET",
      undefined,
      400,
    );
    await request(
      "/api/accounts/1/transactions?from=2026-04-01&to=2026-03-01",
      "GET",
      undefined,
      400,
    );
    const original = await balance(),
      count = (await repo.transactions(1, { page: 1, pageSize: 50 })).total;
    for (const point of ["afterDebit", "afterFirstMutation"]) {
      const a = await repo.account(1),
        b = await repo.account(2);
      await assert.rejects(
        repo.transfer(
          { fromAccountId: 1, toAccountId: 2, amount: "250000.00" },
          {
            [point]: () => {
              throw new Error("simulasi gagal");
            },
          },
        ),
        /simulasi gagal/,
      );
      assert.deepEqual(await repo.account(1), a);
      assert.deepEqual(await repo.account(2), b);
      assert.equal(
        (await repo.transactions(1, { page: 1, pageSize: 50 })).total,
        count,
      );
    }
    const transfer = { fromAccountId: 1, toAccountId: 2, amount: "250000.00" };
    const result = await request("/api/transfers", "POST", transfer, 201);
    assert.equal(result.amount, "250000.00");
    assert.match(result.refNo, /^REF-SIM-T\d+$/);
    const mutation = (
      await repo.transactions(1, { page: 1, pageSize: 50 })
    ).data.find((t) => t.refNo === result.refNo + "-D");
    assert.ok(mutation);
    assert.equal(mutation.amount, "250000.00");
    assert.equal(await balance(), original);
    for (const amount of ["0", "-1", "1.001", "1e3"])
      await request("/api/transfers", "POST", { ...transfer, amount }, 400);
    await request(
      "/api/transfers",
      "POST",
      { ...transfer, toAccountId: 1 },
      400,
    );
    assert.equal(
      (
        await request(
          "/api/transfers",
          "POST",
          { ...transfer, amount: "999999999999.00" },
          409,
        )
      ).error.code,
      "INSUFFICIENT_BALANCE",
    );
    assert.equal(
      (
        await request(
          "/api/transfers",
          "POST",
          { ...transfer, toAccountId: 11 },
          409,
        )
      ).error.code,
      "ACCOUNT_BLOCKED",
    );
    await request(
      "/api/transfers",
      "POST",
      { ...transfer, toAccountId: 999999 },
      404,
    );
    await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        repo.transfer({
          fromAccountId: i % 2 ? 2 : 1,
          toAccountId: i % 2 ? 1 : 2,
          amount: "1.25",
        }),
      ),
    );
    assert.equal(await balance(), original);
    const a = await repo.account(1),
      b = await repo.account(2);
    const racing = await Promise.allSettled(
      [1, 2].map(() =>
        repo.transfer({ fromAccountId: 1, toAccountId: 2, amount: a.balance }),
      ),
    );
    assert.equal(racing.filter((x) => x.status === "fulfilled").length, 1);
    assert.equal(
      racing.find((x) => x.status === "rejected").reason.code,
      "INSUFFICIENT_BALANCE",
    );
    // Pulihkan saldo setelah uji concurrency; dua mutasi pembuktian tetap tersimpan.
    await repo.transfer({
      fromAccountId: 2,
      toAccountId: 1,
      amount: a.balance,
    });
    assert.equal((await repo.account(1)).balance, a.balance);
    assert.equal((await repo.account(2)).balance, b.balance);
    assert.equal(
      (await request("/api/reports/branch-balances")).reduce(
        (n, r) => n + cents(r.balance),
        0n,
      ),
      21800000000n,
    );
    const flow = await request(
      "/api/reports/cashflow?from=2026-03-01&to=2026-03-31",
    );
    assert.match(flow.totalIn, /^\d+\.\d{2}$/);
    const p = {
      sellerId: 1,
      sku: "TEST-" + randomUUID(),
      productName: "Produk " + randomUUID(),
      price: "15000.00",
      stock: 5,
    };
    product = await request("/api/lab/products", "POST", p, 201);
    await request("/api/lab/products", "POST", p, 409);
    assert.equal(
      (
        await request(
          "/api/lab/products?q=" + encodeURIComponent(p.productName),
        )
      ).total,
      1,
    );
    assert.equal(
      (
        await request(
          "/api/lab/products?q=" + encodeURIComponent("' OR 1=1 --"),
        )
      ).total,
      0,
    );
    await request("/api/lab/products/" + product.id, "DELETE", undefined, 204);
    await request("/api/lab/products/" + product.id, "GET", undefined, 404);
    product = null;
    await request("/not-found", "GET", undefined, 404);
    assert.equal((await fetch(http.url + "/docs/")).status, 200);
    console.log(
      "Sesi 33 " +
        repo.kind +
        ": HTTP, CRUD, bind/filter, rollback, concurrency dan lab lulus",
    );
  } finally {
    if (created) await repo.deleteCustomer(created.id);
    if (product) await repo.deleteProduct(product.id);
    await http.close();
  }
}
