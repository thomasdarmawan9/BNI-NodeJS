import { Sequelize } from "sequelize";
import driver from "oracledb";
export function database({
  demo = true,
  logging = false,
  env = process.env,
} = {}) {
  if (demo)
    return new Sequelize({
      dialect: "sqlite",
      storage: ":memory:",
      logging,
      pool: { max: 1, min: 0 },
    });
  if (!env.DB_PASSWORD || env.DB_PASSWORD.startsWith("ISI_"))
    throw new Error("Isi DB_PASSWORD lokal atau gunakan start:demo.");
  // Proses ORM tidak boleh mewarisi pengaturan NUMBER dari lapisan SQL.
  driver.fetchAsString = [];
  driver.fetchTypeHandler = (m) =>
    m.dbType === driver.DB_TYPE_NUMBER && m.scale > 0
      ? { type: driver.STRING }
      : undefined;
  const s = new Sequelize({
    dialect: "oracle",
    dialectModule: driver,
    username: env.DB_USER || "ALP_DEV",
    password: env.DB_PASSWORD,
    dialectOptions: {
      connectString: env.DB_CONNECT_STRING || "localhost:1521/FREEPDB1",
    },
    timezone: "+07:00",
    pool: { max: 5, min: 1, acquire: 2000 },
    logging,
  });
  s.addHook("afterConnect", async (c) => {
    c.callTimeout = 2000;
    await c.execute("ALTER SESSION SET NLS_NUMERIC_CHARACTERS='.,'");
  });
  return s;
}
