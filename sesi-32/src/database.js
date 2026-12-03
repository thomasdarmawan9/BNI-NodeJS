import { Sequelize } from "sequelize";
import oracledb from "oracledb";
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
    throw new Error("Isi .env untuk mode Oracle atau gunakan start:demo.");
  // NUMBER berskala menjadi string; ID/COUNT berskala 0 tetap number.
  oracledb.fetchTypeHandler = (meta) =>
    meta.dbType === oracledb.DB_TYPE_NUMBER && meta.scale > 0
      ? { type: oracledb.STRING }
      : undefined;
  return new Sequelize({
    dialect: "oracle",
    dialectModule: oracledb,
    username: env.DB_USER || "ALP_DEV",
    password: env.DB_PASSWORD,
    dialectOptions: {
      connectString: env.DB_CONNECT_STRING || "localhost:1521/FREEPDB1",
    },
    pool: { max: 5, min: 1, acquire: 30000, idle: 10000 },
    timezone: "+07:00",
    logging,
  });
}
