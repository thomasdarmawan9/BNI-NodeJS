import { runtime } from "../src/runtime.js";
import { checkAlp } from "./check-alp.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const r = await runtime({
  demo: !process.argv.includes("--oracle"),
  layer: "orm",
});
try {
  await checkAlp(r.repo);
  const { stdout } = await promisify(execFile)(process.execPath, [
    "--test",
    fileURLToPath(new URL("./alp.test.js", import.meta.url)),
  ]);
  console.log(stdout);
  console.log(
    "Subtotal 80/80: cek model/endpoint 70 + enam test tim 10. Sisa 20 poin manual: challenge/keputusan.md",
  );
} finally {
  await r.repo.close();
}
