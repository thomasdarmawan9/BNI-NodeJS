import { repository } from "./repositories/index.js";
import { createApp } from "./app.js";
import { userModel } from "./auth/model.js";
import { authConfig } from "./auth/config.js";
import { authService } from "./auth/service.js";
import { seedUsers } from "./auth/seed.js";
import { requestModel } from "./idempotency/model.js";
import { createTransferService } from "./idempotency/service.js";
import { operationalConfig } from "./operations/config.js";
import { createReadiness } from "./operations/health.js";
export async function runtime({ demo = true, logger = console } = {}) {
  const operations = operationalConfig({ demo }),
    config = authConfig({ demo }),
    repo = await repository({ demo, layer: "orm", logging: false });
  try {
    const User = userModel(repo.sequelize, repo.models.Customer),
      Request = requestModel(repo.sequelize, User);
    if (demo) {
      await User.sync();
      await Request.sync();
      await seedUsers(User);
    }
    const audit = (event) =>
      logger.info?.({ at: new Date().toISOString(), ...event });
    const auth = await authService(User, config, audit),
      transfers = createTransferService(repo, Request),
      state = { draining: false };
    const readiness = createReadiness(repo, {
      state,
      version: operations.version,
      timeoutMs: operations.healthTimeout,
    });
    return {
      repo,
      auth,
      config,
      operations,
      Request,
      transfers,
      state,
      app: createApp(repo, auth, config, {
        logger,
        audit,
        transfers,
        readiness,
      }),
      close: () => repo.close(),
    };
  } catch (error) {
    await repo.close();
    throw error;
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
