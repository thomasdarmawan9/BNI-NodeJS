import { runtime, listen } from "./runtime.js";
const { app, repo } = await runtime({ demo: process.argv.includes("--demo") });
const http = await listen(
  app,
  Number(process.env.PORT || 3031),
  process.env.HOST || "127.0.0.1",
);
console.log(
  "Sesi 31 [" +
    repo.kind +
    "] " +
    http.url +
    " — Swagger " +
    http.url +
    "/docs",
);
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  await http.close();
  await repo.close();
}
process.once("SIGINT", () => shutdown().catch(console.error));
process.once("SIGTERM", () => shutdown().catch(console.error));
