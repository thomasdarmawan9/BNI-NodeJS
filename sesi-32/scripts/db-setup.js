import { database } from "../src/database.js";
import { models } from "../src/models.js";
import { seed } from "../src/seed.js";
import { readFile } from "node:fs/promises";
const user = (process.env.DB_USER || "ALP_DEV").toUpperCase();
if (
  !["ALP_DEV", "BNI_LAB"].includes(user) ||
  !process.argv.includes("--confirm=" + user)
)
  throw new Error(
    "Reset lab memerlukan --confirm=" + user + " dan DB_USER ALP_DEV/BNI_LAB",
  );
const s = database({ demo: false });
try {
  await s.authenticate();
  for (const table of [
    "S32_CUSTOMER_PRODUCTS",
    "S32_TRANSACTIONS",
    "S32_PROFILES",
    "S32_ACCOUNTS",
    "S32_PRODUCTS",
    "S32_CUSTOMERS",
    "S32_NOTES",
  ]) {
    try {
      await s.query("DROP TABLE " + table + " CASCADE CONSTRAINTS PURGE");
    } catch (e) {
      if (e.original?.errorNum !== 942) throw e;
    }
  }
  const sql = await readFile(
    new URL("../db/01-schema.sql", import.meta.url),
    "utf8",
  );
  for (const statement of sql
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean))
    await s.query(statement);
  await seed(s, models(s));
  console.log("Tabel S32_* dan seed ORM siap. Tabel sesi 31 tidak diubah.");
} finally {
  await s.close();
}
