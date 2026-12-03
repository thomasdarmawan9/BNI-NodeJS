import driver from "oracledb";
import { config } from "../src/config.js";
import { confirmLab, runSqlFile } from "./sql-files.js";
const cfg = config();
confirmLab(cfg);
const c = await driver.getConnection({
  user: cfg.db.user,
  password: cfg.db.password,
  connectString: cfg.db.connectString,
});
try {
  const existing = await c.execute(
    "SELECT table_name FROM user_tables WHERE table_name IN ('MKT_ORDERS','MKT_ORDER_ITEMS')",
  );
  if (existing.rows.length)
    throw new Error(
      "Tabel ALP sudah ada; isi lama dipertahankan. Gunakan tabel sesi 30 yang sudah siap.",
    );
  await runSqlFile(c, "05-alp.sql");
  await c.commit();
  console.log("Lab ALP orders/items siap");
} finally {
  await c.close();
}
