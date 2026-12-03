export function config(env = process.env) {
  const db = {
    user: env.DB_USER || "ALP_DEV",
    password: env.DB_PASSWORD,
    connectString: env.DB_CONNECT_STRING || "localhost:1521/FREEPDB1",
    poolMin: Number(env.DB_POOL_MIN || 1),
    poolMax: Number(env.DB_POOL_MAX || 5),
    queueTimeout: 3000,
    callTimeout: 5000,
  };
  if (!db.password || db.password.startsWith("ISI_"))
    throw new Error(
      "Isi DB_PASSWORD dalam .env lokal untuk mode Oracle; gunakan start:demo tanpa database.",
    );
  return { db };
}
