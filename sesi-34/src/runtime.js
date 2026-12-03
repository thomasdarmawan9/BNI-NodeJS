import { repository } from "./repositories/index.js";
import { createApp } from "./app.js";
import { userModel } from "./auth/model.js";
import { authConfig } from "./auth/config.js";
import { authService } from "./auth/service.js";
import { seedUsers } from "./auth/seed.js";
export async function runtime({ demo = true, logger = console } = {}) {
  const config = authConfig({ demo }),
    repo = await repository({ demo, layer: "orm", logging: false });
  try {
    const User = userModel(repo.sequelize, repo.models.Customer);
    if (demo) {
      await User.sync();
      await seedUsers(User);
    }
    const audit = (event) =>
      logger.info?.({ at: new Date().toISOString(), ...event });
    const auth = await authService(User, config, audit);
    return {
      repo,
      auth,
      config,
      app: createApp(repo, auth, config, { logger, audit }),
      close: () => repo.close(),
    };
  } catch (e) {
    await repo.close();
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
