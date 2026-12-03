// Hanya satu lapisan driver dimuat per proses: mencegah konflik pengaturan global NUMBER.
export async function repository({
  demo = true,
  layer = "orm",
  logging = false,
} = {}) {
  if (!["sql", "orm"].includes(layer))
    throw new Error("DATA_LAYER harus sql atau orm");
  if (layer === "sql") {
    if (demo) {
      const { memoryRepository } = await import("./memory.js");
      return memoryRepository();
    }
    const [{ createOracleDatabase }, { config }, { oracleRepository }] =
      await Promise.all([
        import("../oracle.js"),
        import("../config.js"),
        import("./sql/index.js"),
      ]);
    const db = createOracleDatabase(config());
    await db.initPool();
    return oracleRepository(db);
  }
  const [{ database }, { models }, { ormRepository }] = await Promise.all([
    import("../database.js"),
    import("../models.js"),
    import("./orm/index.js"),
  ]);
  const s = database({ demo, logging });
  try {
    const m = models(s);
    await s.authenticate();
    if (demo) {
      await s.sync();
      const { seedSqlite } = await import("../../db/seed-sqlite.js");
      await seedSqlite(s, m);
    }
    return ormRepository(s, m);
  } catch (e) {
    await s.close();
    throw e;
  }
}
