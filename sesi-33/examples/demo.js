import { runtime, listen } from "../src/runtime.js";
const r = await runtime(),
  h = await listen(r.app);
try {
  for (const path of [
    "/api/customers?page=2&pageSize=2&q=contoh&segment=UMKM",
    "/api/accounts/1/transactions?from=2026-03-01&to=2026-03-31",
  ]) {
    const response = await fetch(h.url + path);
    console.log(path, await response.json());
  }
  const transfer = await fetch(h.url + "/api/transfers", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fromAccountId: 1,
      toAccountId: 2,
      amount: "250000.00",
    }),
  });
  console.log("Transfer:", await transfer.json());
  console.log("Saldo rekening 1:", (await r.repo.account(1)).balance);
} finally {
  await h.close();
  await r.repo.close();
}
