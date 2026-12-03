import test from "node:test";
import assert from "node:assert/strict";
import { runtime } from "../src/runtime.js";
import { exerciseSecurity } from "./scenarios-security.js";
import { authConfig } from "../src/auth/config.js";
import { DEMO_PASSWORD } from "../src/auth/seed.js";
test("Konfigurasi Oracle/auth menolak secret yang hilang atau placeholder", () => {
  assert.throws(() => authConfig({ env: {} }), /JWT_SECRET/);
  assert.throws(
    () =>
      authConfig({
        env: { JWT_SECRET: "ISI_SECRET_ACAK_YANG_BELUM_DIGANTI_123" },
      }),
    /JWT_SECRET/,
  );
  assert.equal(authConfig({ demo: true, env: {} }).secret.length, 64);
});
test("Keamanan API pada Sequelize SQLite", async (t) => {
  const logs = [],
    logger = {
      info: (event) => logs.push(event),
      error: (event) => logs.push(event),
    };
  const r = await runtime({ logger });
  try {
    const tokens = await exerciseSecurity(r, (name, fn) => t.test(name, fn));
    const text = JSON.stringify(logs);
    for (const secret of [
      DEMO_PASSWORD,
      r.config.secret,
      ...Object.values(tokens),
    ])
      assert.ok(!text.includes(secret), "Secret/token tidak boleh masuk log");
    assert.ok(logs.some((x) => x.event === "access_denied"));
    assert.ok(logs.some((x) => x.event === "invalid_token"));
  } finally {
    await r.close();
  }
});
