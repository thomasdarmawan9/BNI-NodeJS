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
  throw new Error(
    "Gunakan --confirm=" + user + " hanya pada schema lab ALP_DEV/BNI_LAB",
  );
const s = database({ demo: false });
try {
  await s.authenticate();
  try {
    await s.query("DROP TABLE S34_USERS PURGE");
  } catch (e) {
    if (e.original?.errorNum !== 942) throw e;
  }
  await s.query(
    (await readFile(new URL("../db/04-users.sql", import.meta.url), "utf8"))
      .trim()
      .replace(/;$/, ""),
  );
  await seedUsers(userModel(s, models(s).Customer));
  console.log("User demo sesi 34 dibuat. Kredensial publik lab ada di README.");
} finally {
  await s.close();
}
