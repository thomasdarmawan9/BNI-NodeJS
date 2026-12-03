import { randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { runtime, listen } from "../src/runtime.js";
import { DEMO_PASSWORD } from "../src/auth/seed.js";
import { cents } from "../src/fixture.js";
process.env.JWT_SECRET ||= randomBytes(32).toString("hex");
const r = await runtime({ demo: false, logger: {} }),
  h = await listen(r.app);
try {
  const login = await fetch(h.url + "/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "demo.rina", password: DEMO_PASSWORD }),
  });
  assert.equal(login.status, 200);
  const { accessToken } = await login.json();
  const user = await r.auth.User.findOne({ where: { username: "demo.rina" } }),
    body = { fromAccountId: 1, toAccountId: 2, amount: "1.25" },
    key = randomUUID();
  const before = cents((await r.repo.account(1)).balance),
    count = await r.repo.models.Transaction.count();
  const send = () =>
    fetch(h.url + "/api/transfers", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: "Bearer " + accessToken,
        "Idempotency-Key": key,
      },
      body: JSON.stringify(body),
    });
  const results = await Promise.all([send(), send()]);
  for (const response of results) assert.equal(response.status, 201);
  assert.deepEqual(await results[0].json(), await results[1].json());
  assert.equal(cents((await r.repo.account(1)).balance), before - 125n);
  assert.equal(await r.repo.models.Transaction.count(), count + 2);
  const failedKey = randomUUID(),
    a = await r.repo.account(1);
  await assert.rejects(
    r.transfers.execute(user, body, failedKey, {
      afterDebit: () => {
        throw new Error("rollback-oracle");
      },
    }),
    /rollback-oracle/,
  );
  assert.deepEqual(await r.repo.account(1), a);
  assert.equal(
    await r.Request.count({ where: { userId: user.id, key: failedKey } }),
    0,
  );
  assert.equal((await (await fetch(h.url + "/health")).json()).db, "up");
  console.log(
    "Oracle asli: idempotency concurrent, saldo tepat, mutasi tunggal, rollback key dan readiness lulus.",
  );
} finally {
  await h.close();
  await r.close();
}
