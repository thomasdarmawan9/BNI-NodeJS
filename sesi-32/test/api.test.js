import test from "node:test";
import { runtime } from "../src/runtime.js";
import { exercise } from "./scenarios.js";
test("Sequelize: HTTP, relasi, query dan transaksi pada database SQLite nyata", async () => {
  const r = await runtime();
  try {
    await exercise(r);
  } finally {
    await r.close();
  }
});
