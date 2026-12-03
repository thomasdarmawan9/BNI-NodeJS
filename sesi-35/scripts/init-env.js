import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
const file = new URL("../.env", import.meta.url),
  sample = await readFile(new URL("../.env.example", import.meta.url), "utf8");
try {
  await writeFile(
    file,
    sample.replace(
      "JWT_SECRET=ISI_SECRET_ACAK",
      "JWT_SECRET=" + randomBytes(32).toString("hex"),
    ),
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    ".env dibuat dengan JWT secret acak; lengkapi koneksi Oracle lokal bila diperlukan.",
  );
} catch (e) {
  if (e.code === "EEXIST")
    console.log(".env sudah ada; isi lama dipertahankan.");
  else throw e;
}
