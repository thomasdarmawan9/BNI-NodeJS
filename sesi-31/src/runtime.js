import { createApp } from "./app.js";
import { memoryRepository } from "./repositories/memory.js";
import { oracleRepository } from "./repositories/oracle.js";
import { createOracleDatabase } from "./oracle.js";
import { config } from "./config.js";
export async function runtime({ demo = true } = {}) {
  let repo;
  if (demo) repo = memoryRepository();
  else {
    const db = createOracleDatabase(config());
    await db.initPool();
    repo = oracleRepository(db);
  }
  return { repo, app: createApp(repo) };
}
export async function listen(app, port = 0, host = "127.0.0.1") {
  const server = await new Promise((resolve, reject) => {
    const s = app.listen(port, host, () => resolve(s));
    s.on("error", reject);
  });
  return {
    server,
    url: "http://" + host + ":" + server.address().port,
    close: () =>
      new Promise((resolve, reject) =>
        server.close((e) => (e ? reject(e) : resolve())),
      ),
  };
}
