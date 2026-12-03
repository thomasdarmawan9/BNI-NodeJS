import { it, expect, jest } from "@jest/globals";
import { operationalConfig } from "../../src/operations/config.js";
import { oracleOptions } from "../../src/operations/oracle-options.js";
import { createReadiness, withTimeout } from "../../src/operations/health.js";
import { shutdownHandler } from "../../src/operations/shutdown.js";
it("configuration fail fast menyebut nama variable, tanpa nilai secret", () => {
  expect(() => operationalConfig({ env: {} })).toThrow("DB_USER");
  expect(() =>
    operationalConfig({ demo: true, env: { PORT: "invalid" } }),
  ).toThrow("PORT");
  expect(operationalConfig({ demo: true, env: { PORT: "12345" } }).port).toBe(
    12345,
  );
  const env = {
    DB_USER: "user",
    DB_PASSWORD: "password-local",
    DB_CONNECT_STRING: "localhost:1521/FREEPDB1",
  };
  expect(oracleOptions(env)).toMatchObject({
    user: "user",
    connectString: env.DB_CONNECT_STRING,
  });
  const wallet = Buffer.from(
    "-----BEGIN ENCRYPTED PRIVATE KEY-----\nfixture\n-----END ENCRYPTED PRIVATE KEY-----",
  ).toString("base64");
  expect(
    oracleOptions({
      ...env,
      DB_WALLET_PEM_BASE64: wallet,
      DB_WALLET_PASSWORD: "fixture",
    }).walletContent,
  ).toContain("BEGIN");
  expect(() =>
    oracleOptions({ ...env, DB_WALLET_PEM_BASE64: "not base64" }),
  ).toThrow("BASE64");
  expect(() => oracleOptions({ ...env, DB_WALLET_PEM_BASE64: wallet })).toThrow(
    "PASSWORD",
  );
});
it("readiness gagal ketika DB down atau draining; query sehat diuji sungguhan oleh integration", async () => {
  const repo = {
    kind: "orm-oracle",
    sequelize: {
      getDialect: () => "oracle",
      query: jest.fn().mockRejectedValue(new Error("private connection data")),
    },
  };
  const state = { draining: false },
    ready = createReadiness(repo, { state });
  expect(await ready()).toEqual({
    status: 503,
    body: { status: "error", db: "down", version: "local" },
  });
  state.draining = true;
  expect((await ready()).status).toBe(503);
  expect(repo.sequelize.query).toHaveBeenCalledTimes(1);
});
it("dependency timeout tidak membiarkan timer tetap hidup", async () => {
  jest.useFakeTimers();
  try {
    const pending = withTimeout(() => new Promise(() => {}), 50);
    const assertion = expect(pending).rejects.toThrow("DEPENDENCY_TIMEOUT");
    await jest.advanceTimersByTimeAsync(50);
    await assertion;
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});
it("shutdown idempotent: tutup HTTP, tunggu pool, tandai draining", async () => {
  const server = {
      close: jest.fn((cb) => cb()),
      closeAllConnections: jest.fn(),
    },
    pool = jest.fn().mockResolvedValue(),
    state = { draining: false };
  const shutdown = shutdownHandler(server, pool, { state, logger: {} });
  await Promise.all([shutdown(), shutdown()]);
  expect(state.draining).toBe(true);
  expect(server.close).toHaveBeenCalledTimes(1);
  expect(pool).toHaveBeenCalledTimes(1);
});
