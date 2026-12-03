import driver from "oracledb";
import { config } from "../src/config.js";
import { confirmLab, runSqlFile } from "./sql-files.js";
import { seed } from "../db/seed.js";
const cfg = config();
confirmLab(cfg);
const c = await driver.getConnection({
  user: cfg.db.user,
  password: cfg.db.password,
  connectString: cfg.db.connectString,
});
try {
  for (const table of ["transactions", "accounts", "customers", "branches"])
    try {
      await c.execute("DROP TABLE " + table + " CASCADE CONSTRAINTS PURGE");
    } catch (e) {
      if (e.errorNum !== 942) throw e;
    }
  try {
    await c.execute("DROP SEQUENCE transfer_ref_seq");
  } catch (e) {
    if (e.errorNum !== 2289) throw e;
  }
  await runSqlFile(c, "01-schema.sql");
  await seed(c);
  await c.commit();
  console.log(
    "Schema sesi 31 siap: 3 cabang, 12 nasabah, 15 rekening, 125 mutasi; total saldo 218000000.00",
  );
} finally {
  await c.close();
}
