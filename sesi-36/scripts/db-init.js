// Bootstrap khusus lab kosong. Tidak pernah DROP atau mengubah tabel lama.
import driver from "oracledb";
import { config } from "../src/config.js";
import { confirmLab, runSqlFile } from "./sql-files.js";
import { seed } from "../db/seed.js";
import { database } from "../src/database.js";
import { models } from "../src/models.js";
import { userModel } from "../src/auth/model.js";
import { seedUsers } from "../src/auth/seed.js";
const cfg = config();
confirmLab(cfg);
if (process.env.LAB_ALLOW_DEMO_USERS !== "true")
  throw new Error("Bootstrap lab memerlukan LAB_ALLOW_DEMO_USERS=true");
const tables = [
  "BRANCHES",
  "CUSTOMERS",
  "ACCOUNTS",
  "TRANSACTIONS",
  "MKT_SELLERS",
  "MKT_PRODUCTS",
  "S36_USERS",
  "S36_TRANSFER_REQUESTS",
];
const c = await driver.getConnection({
  user: cfg.db.user,
  password: cfg.db.password,
  connectString: cfg.db.connectString,
});
try {
  const result = await c.execute("SELECT table_name FROM user_tables");
  const existing = new Set(result.rows.map((r) => r[0])),
    present = tables.filter((t) => existing.has(t));
  if (present.length === tables.length)
    console.log("Schema lab sudah lengkap; data dipertahankan.");
  else if (present.length)
    throw new Error(
      "Schema lab belum lengkap; periksa dan lengkapi secara eksplisit. Tidak ada tabel yang dihapus.",
    );
  else {
    await runSqlFile(c, "01-schema.sql");
    await seed(c);
    await runSqlFile(c, "03-lab.sql");
    await runSqlFile(c, "04-users.sql");
    await runSqlFile(c, "05-idempotency.sql");
    await c.commit();
    const s = database({ demo: false });
    try {
      await seedUsers(userModel(s, models(s).Customer));
    } finally {
      await s.close();
    }
    console.log(
      "Bootstrap lab selesai. Jalankan ulang untuk membuktikan data tetap dipertahankan.",
    );
  }
} finally {
  await c.close();
}
