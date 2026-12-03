import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { runtime, listen } from "../src/runtime.js";
const r = await runtime({ demo: !process.argv.includes("--oracle") }),
  h = await listen(r.app);
let id,
  score = 0;
const req = async (path, method = "GET", body) =>
  fetch(h.url + "/api/lab/products" + path, {
    method,
    headers: { "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
try {
  const first = await req("?page=1&pageSize=2");
  assert.equal(first.status, 200);
  const page = await first.json();
  assert.equal(page.pageSize, 2);
  assert.equal(page.data.length, 2);
  const second = await (await req("?page=2&pageSize=2")).json();
  assert.ok(second.data.length > 0);
  assert.ok(
    second.data.every(
      (row) => !page.data.some((previous) => previous.id === row.id),
    ),
  );
  assert.equal((await req("?pageSize=51")).status, 400);
  score += 20;
  const unique = randomUUID(),
    input = {
      sellerId: 1,
      sku: "LAB-" + unique,
      productName: "Uji " + unique,
      price: "15000.00",
      stock: 5,
    };
  assert.equal((await req("", "POST", { sku: "", price: "-1" })).status, 400);
  const created = await req("", "POST", input);
  assert.equal(created.status, 201);
  id = (await created.json()).id;
  score += 20;
  assert.equal((await req("/" + id)).status, 200);
  assert.equal((await req("/abc")).status, 400);
  assert.equal((await req("/999999")).status, 404);
  score += 10;
  const duplicate = await req("", "POST", input);
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).error.code, "DUPLICATE");
  score += 10;
  assert.equal(
    (await (await req("?q=" + encodeURIComponent(input.productName))).json())
      .total,
    1,
  );
  const injected = await (
    await req("?q=" + encodeURIComponent("' OR 1=1 --"))
  ).json();
  assert.equal(injected.total, 0);
  score += 10;
  assert.equal((await req("/" + id, "DELETE")).status, 204);
  assert.equal((await req("/" + id)).status, 404);
  id = null;
  score += 10;
  console.log(
    "Lab marketplace " +
      score +
      "/80 otomatis. Sisa 20 poin: review manual dan koleksi Bruno lab dua kali.",
  );
} finally {
  if (id) await req("/" + id, "DELETE");
  await h.close();
  await r.repo.close();
}
