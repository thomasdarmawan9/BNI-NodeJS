import test from "node:test";
import assert from "node:assert/strict";
import { memoryRepository } from "../src/repositories/memory.js";
import { exercise } from "./scenarios.js";
import SwaggerParser from "@apidevtools/swagger-parser";
import { fileURLToPath } from "node:url";
import { normalize } from "../src/errors.js";
import { runtime } from "../src/runtime.js";
test("Skenario REST lengkap pada demo offline", async () => {
  await exercise(memoryRepository());
});
test("Repository Sequelize memenuhi skenario kontrak SQL sesi 31", async () => {
  const r = await runtime();
  try {
    await exercise(r.repo);
  } finally {
    await r.repo.close();
  }
});
test("OpenAPI valid dan mendokumentasikan 12 operasi inti", async () => {
  const doc = await SwaggerParser.validate(
    fileURLToPath(new URL("../openapi.yaml", import.meta.url)),
  );
  const ops = Object.entries(doc.paths)
    .filter(([p]) => !p.includes("/lab/") && !p.includes("/alp/"))
    .reduce((n, [, v]) => n + Object.keys(v).length, 0);
  assert.equal(ops, 12);
});
test("Pemetaan error Oracle tidak membocorkan pesan SQL", () => {
  for (const [num, code, status] of [
    [1, "DUPLICATE", 409],
    [2291, "VALIDATION_ERROR", 400],
    [2292, "HAS_RELATED_DATA", 409],
    [942, "INTERNAL_ERROR", 500],
  ]) {
    const e = normalize({ errorNum: num, message: "SQL rahasia" });
    assert.equal(e.code, code);
    assert.equal(e.status, status);
    assert.ok(!e.message.includes("SQL"));
  }
  assert.equal(
    normalize({ errorNum: 2292, message: "FK_ACCOUNTS_CUSTOMER" }).code,
    "CUSTOMER_HAS_ACCOUNTS",
  );
});
