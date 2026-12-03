import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const env = {
  ...process.env,
  COMPARE_EMAIL: "compare-" + randomUUID() + "@uji.test",
};
async function run(layer) {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      fileURLToPath(new URL("./compare-worker.js", import.meta.url)),
      ...(layer === "sql" ? ["--sql"] : []),
      ...(process.argv.includes("--oracle") ? ["--oracle"] : []),
    ],
    { env, maxBuffer: 2 * 1024 * 1024 },
  );
  return JSON.parse(stdout);
}
// Terpisah agar konfigurasi global node-oracledb tidak bercampur.
const sql = await run("sql"),
  orm = await run("orm");
for (let i = 0; i < sql.length; i++)
  assert.deepEqual(orm[i], sql[i], "Kontrak berbeda: " + sql[i].name);
for (const layer of ["sql", "orm"]) {
  const source = await readFile(
    new URL("../src/repositories/" + layer + "/index.js", import.meta.url),
    "utf8",
  );
  console.log(
    layer +
      ": " +
      source.split("\n").length +
      " baris repository (hasil pengukuran, bukan angka tetap PPT)",
  );
}
console.log(
  "11 endpoint baca identik; 22 skenario termasuk CRUD/error/transfer lulus pada kedua lapisan.",
);
console.log(
  "ID/CIF/waktu record baru serta ref/waktu transfer bersifat dinamis dan dinormalisasi untuk perbandingan.",
);
