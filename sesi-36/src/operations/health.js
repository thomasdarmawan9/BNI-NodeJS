export async function withTimeout(task, timeoutMs) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(task),
      new Promise((resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error("DEPENDENCY_TIMEOUT")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
export function createReadiness(
  repo,
  { timeoutMs = 2000, state = { draining: false }, version = "local" } = {},
) {
  return async () => {
    if (state.draining)
      return {
        status: 503,
        body: { status: "error", db: "unavailable", draining: true, version },
      };
    try {
      await withTimeout(
        () =>
          repo.sequelize.query(
            repo.sequelize.getDialect() === "oracle"
              ? "SELECT 1 FROM dual"
              : "SELECT 1",
          ),
        timeoutMs,
      );
      return {
        status: 200,
        body: { status: "ok", db: "up", mode: repo.kind, version },
      };
    } catch {
      return { status: 503, body: { status: "error", db: "down", version } };
    }
  };
}
