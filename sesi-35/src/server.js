import { runtime, listen } from "./runtime.js";
import { shutdownHandler } from "./operations/shutdown.js";
const mode = process.argv.includes("--demo")
  ? "demo"
  : process.env.APP_MODE || "oracle";
if (!["demo", "oracle"].includes(mode))
  throw new Error("APP_MODE harus demo atau oracle");
const logger = {
  info: (event) => console.log(JSON.stringify({ level: "info", ...event })),
  error: (event) => console.error(JSON.stringify({ level: "error", ...event })),
};
const r = await runtime({ demo: mode === "demo", logger });
let http;
try {
  http = await listen(r.app, r.operations.port, r.operations.host);
} catch (error) {
  await r.close();
  throw error;
}
logger.info({
  event: "listening",
  session: 35,
  mode,
  url: http.url,
  version: r.operations.version,
});
const shutdown = shutdownHandler(http.server, r.close, {
  state: r.state,
  timeoutMs: r.operations.shutdownTimeout,
  logger,
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () =>
    shutdown(signal).catch((error) => {
      logger.error({ event: "shutdown_error", kind: error.name });
      process.exitCode = 1;
    }),
  );
