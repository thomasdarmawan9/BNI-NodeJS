import { createApp } from "./app.js";
import { repository } from "./repositories/index.js";
export async function runtime({
  demo = true,
  layer = process.env.DATA_LAYER || "orm",
  logging = process.env.DB_LOG_SQL === "true" ? console.log : false,
} = {}) {
  const repo = await repository({ demo, layer, logging });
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
