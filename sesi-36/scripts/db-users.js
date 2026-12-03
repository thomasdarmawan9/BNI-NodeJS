import { database } from "../src/database.js";
import { models } from "../src/models.js";
import { userModel } from "../src/auth/model.js";
import { seedUsers } from "../src/auth/seed.js";
import { readFile } from "node:fs/promises";
const user = (process.env.DB_USER || "ALP_DEV").toUpperCase();
if (
  !["ALP_DEV", "BNI_LAB"].includes(user) ||
  !process.argv.includes("--confirm=" + user)
)
  throw new Error("Reset user lab memerlukan --confirm=" + user);
const s = database({ demo: false });
try {
  await s.authenticate();
  for (const table of ["S36_TRANSFER_REQUESTS", "S36_USERS"])
    try {
      await s.query("DROP TABLE " + table + " PURGE");
    } catch (e) {
      if (e.original?.errorNum !== 942) throw e;
    }
  for (const file of ["04-users.sql", "05-idempotency.sql"])
    await s.query(
      (await readFile(new URL("../db/" + file, import.meta.url), "utf8"))
        .trim()
        .replace(/;$/, ""),
    );
  await seedUsers(userModel(s, models(s).Customer));
  console.log("User dan tabel idempotency sesi 36 siap pada schema lab.");
} finally {
  await s.close();
}
