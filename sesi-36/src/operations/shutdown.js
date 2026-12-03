export function shutdownHandler(
  server,
  closePool,
  {
    state,
    timeoutMs = 10000,
    logger = console,
    exit = (code) => process.exit(code),
  } = {},
) {
  let closing;
  return function shutdown(signal = "SIGTERM") {
    if (closing) return closing;
    state.draining = true;
    closing = (async () => {
      const timer = setTimeout(() => {
        server.closeAllConnections();
        logger.error?.({ event: "shutdown_timeout" });
        exit(1);
      }, timeoutMs);
      timer.unref();
      try {
        logger.info?.({ event: "shutdown_started", signal });
        await new Promise((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        );
        await closePool();
        logger.info?.({ event: "shutdown_complete" });
      } finally {
        clearTimeout(timer);
      }
    })();
    return closing;
  };
}
