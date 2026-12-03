import { database } from "./database.js";
import { models } from "./models.js";
import { seed } from "./seed.js";
import { service } from "./service.js";
import { createApp } from "./app.js";
export async function runtime({ demo = true, logging = false } = {}) {
  const sequelize = database({ demo, logging });
  try {
    const m = models(sequelize);
    await sequelize.authenticate();
    // Hanya database SQLite :memory: baru yang dibuat otomatis, tanpa alter/force.
    if (demo) {
      await sequelize.sync();
      await seed(sequelize, m);
    }
    const s = service(sequelize, m);
    s.models = m;
    return {
      sequelize,
      models: m,
      service: s,
      app: createApp(s, demo ? "sqlite-demo" : "oracle"),
      close: () => sequelize.close(),
    };
  } catch (e) {
    await sequelize.close();
    throw e;
  }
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
