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
  for (const table of ["mkt_products", "mkt_sellers"])
    try {
      await c.execute("DROP TABLE " + table + " CASCADE CONSTRAINTS PURGE");
    } catch (e) {
      if (e.errorNum !== 942) throw e;
    }
  await runSqlFile(c, "03-lab.sql");
  await c.commit();
  console.log("Lab marketplace siap");
} finally {
  await c.close();
}
