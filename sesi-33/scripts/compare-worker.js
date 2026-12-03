import assert from "node:assert/strict";
import { runtime, listen } from "../src/runtime.js";
const r = await runtime({
  demo: !process.argv.includes("--oracle"),
  layer: process.argv.includes("--sql") ? "sql" : "orm",
  logging: false,
});
const h = await listen(r.app),
  results = [];
let customer,
  transferred = false;
async function req(
  name,
  path,
  method = "GET",
  body,
  status = 200,
  owned = false,
) {
  const response = await fetch(h.url + path, {
    method,
    headers: { "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.text();
  let data = text ? JSON.parse(text) : null;
  assert.equal(response.status, status, name + ": " + text);
  if (owned && data) {
    customer = data;
    data = {
      ...data,
      id: "<generated>",
      cifNo: "<generated>",
      createdAt: "<generated>",
    };
  }
  if (name === "transfer") {
    transferred = true;
    data = { ...data, refNo: "<generated>", txnAt: "<generated>" };
  }
  results.push({ name, status: response.status, body: data });
  return owned ? customer : data;
}
try {
  const paths = [
    "/api/branches",
    "/api/customers",
    "/api/customers/1",
    "/api/customers/1/accounts",
    "/api/accounts/1",
    "/api/accounts/1/transactions?from=2026-03-01&to=2026-03-31",
    "/api/accounts/1/transactions?from=2026-03-01&to=2026-03-31&page=2&pageSize=2",
    "/api/reports/branch-balances",
    "/api/reports/cashflow?from=2026-03-01&to=2026-03-31",
    "/api/customers?page=2&pageSize=2&q=contoh&segment=UMKM",
    "/api/customers?q=" + encodeURIComponent("' OR 1=1 --"),
  ];
  for (const path of paths) await req(path, path);
  await req("id invalid", "/api/customers/abc", "GET", null, 400);
  await req("not found", "/api/customers/999999", "GET", null, 404);
  await req("page invalid", "/api/customers?page=0", "GET", null, 400);
  await req("related", "/api/customers/1", "DELETE", null, 409);
  const input = {
    fullName: "Compare Contoh",
    email: process.env.COMPARE_EMAIL,
    phone: null,
    branchId: 1,
    segment: "UMKM",
  };
  await req("create", "/api/customers", "POST", input, 201, true);
  await req("duplicate", "/api/customers", "POST", input, 409);
  await req(
    "update",
    "/api/customers/" + customer.id,
    "PUT",
    { ...input, fullName: "Compare Diubah" },
    200,
    true,
  );
  await req(
    "read created",
    "/api/customers/" + customer.id,
    "GET",
    null,
    200,
    true,
  );
  const deletedId = customer.id;
  await req("delete", "/api/customers/" + deletedId, "DELETE", null, 204);
  customer = null;
  await req("read deleted", "/api/customers/" + deletedId, "GET", null, 404);
  await req(
    "transfer",
    "/api/transfers",
    "POST",
    { fromAccountId: 1, toAccountId: 2, amount: "250000.00" },
    201,
  );
  assert.equal(results.length, 22);
  process.stdout.write(JSON.stringify(results));
} finally {
  if (transferred)
    await r.repo.transfer({
      fromAccountId: 2,
      toAccountId: 1,
      amount: "250000.00",
    });
  if (customer) await r.repo.deleteCustomer(customer.id);
  await h.close();
  await r.repo.close();
}
