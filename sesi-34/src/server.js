import { runtime, listen } from "./runtime.js";
const r = await runtime({ demo: process.argv.includes("--demo") });
const h = await listen(
  r.app,
  Number(process.env.PORT || 3034),
  process.env.HOST || "127.0.0.1",
);
console.log(
  "Sesi 34 [" + r.repo.kind + "] " + h.url + " — Swagger " + h.url + "/docs/",
);
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  await h.close();
  await r.close();
}
process.once("SIGINT", () => shutdown().catch(console.error));
process.once("SIGTERM", () => shutdown().catch(console.error));
