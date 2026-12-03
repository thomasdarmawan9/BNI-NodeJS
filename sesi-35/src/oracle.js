import oracledb from "oracledb";

export function createOracleDatabase(config, driver = oracledb) {
  driver.outFormat = driver.OUT_FORMAT_OBJECT;
  driver.fetchAsString = [driver.NUMBER];
  let pool, starting;
  async function initPool() {
    if (pool) return pool;
    if (starting) return starting;
    starting = (async () => {
      const candidate = await driver.createPool({
        user: config.db.user,
        password: config.db.password,
        connectString: config.db.connectString,
        poolMin: config.db.poolMin,
        poolMax: config.db.poolMax,
        poolIncrement: 1,
        queueTimeout: config.db.queueTimeout,
      });
      try {
        // Fail fast: createPool Thin belum membuktikan password/service benar.
        const connection = await candidate.getConnection();
        await connection.close();
        pool = candidate;
        return pool;
      } catch (error) {
        await candidate.close(0).catch(() => {});
        throw error;
      }
    })();
    try {
      return await starting;
    } finally {
      starting = undefined;
    }
  }
  async function getConnection() {
    if (!pool)
      throw Object.assign(new Error("Pool belum diinisialisasi"), {
        code: "POOL_NOT_READY",
      });
    const connection = await pool.getConnection();
    connection.callTimeout = config.db.callTimeout;
    return connection;
  }
  return {
    kind: "oracle",
    initPool,
    getConnection,
    async query(sql, binds = {}, options = {}) {
      const connection = await getConnection();
      try {
        return await connection.execute(sql, binds, {
          outFormat: driver.OUT_FORMAT_OBJECT,
          ...options,
        });
      } finally {
        await connection.close();
      }
    },
    async transaction(task) {
      const connection = await getConnection();
      try {
        const value = await task(connection);
        await connection.commit();
        return value;
      } catch (error) {
        await connection.rollback().catch(() => {});
        throw error;
      } finally {
        await connection.close();
      }
    },
    poolStatus() {
      return pool
        ? {
            open: pool.connectionsOpen,
            inUse: pool.connectionsInUse,
            max: pool.poolMax,
          }
        : null;
    },
    async closePool() {
      if (starting) await starting;
      if (!pool) return;
      const closing = pool;
      pool = undefined;
      await closing.close(10);
    },
  };
}
