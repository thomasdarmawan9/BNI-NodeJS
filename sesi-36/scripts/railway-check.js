import assert from "node:assert/strict";
import definition, { partial } from "../.railway/railway.ts";
import { createRailwayContext } from "railway/iac";
// Hanya evaluasi SDK lokal. Tidak login, tidak membuat/mengubah resource Railway.
const spec = await definition(
  createRailwayContext({ command: "plan", environment: "production" }),
);
assert.equal(spec.name, "BNI-NodeJS");
assert.equal(spec.resources.length, 1);
assert.equal(partial, "bni-nodejs-api");
assert.ok(JSON.stringify(spec).includes("/health"));
assert.ok(JSON.stringify(spec).includes("/sesi-36"));
console.log(
  "Konfigurasi Railway IaC dievaluasi lokal dengan SDK resmi: 1 service, healthcheck, Dockerfile dan monorepo. Tidak ada deployment dijalankan.",
);
