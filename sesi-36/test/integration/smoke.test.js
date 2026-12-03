import { it, expect } from "@jest/globals";
import { runtime, listen } from "../../src/runtime.js";
import { smoke } from "../../src/operations/smoke.js";
import { DEMO_PASSWORD } from "../../src/auth/seed.js";
it("smoke menjalankan health/docs/JWT/role secara read-only pada server nyata", async () => {
  const r = await runtime({ logger: {} }),
    h = await listen(r.app);
  try {
    const before = await r.repo.models.Transaction.count(),
      balances = await r.repo.branchBalances();
    await smoke(h.url, {
      username: "demo.rina",
      password: DEMO_PASSWORD,
      accountId: 1,
      allowDemo: true,
      log: () => {},
    });
    expect(await r.repo.models.Transaction.count()).toBe(before);
    expect(await r.repo.branchBalances()).toEqual(balances);
    await expect(
      smoke(h.url, {
        username: "demo.rina",
        password: DEMO_PASSWORD,
        accountId: 1,
        log: () => {},
      }),
    ).rejects.toThrow("Oracle");
  } finally {
    await h.close();
    await r.close();
  }
});
