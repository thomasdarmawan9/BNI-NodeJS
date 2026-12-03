import { readFile } from "node:fs/promises";

// Runner untuk file SQL sederhana milik project; tidak untuk PL/SQL atau SQL*Plus.
export function splitSql(text) {
  const result = [];
  let statement = "",
    quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (!quoted && char === "-" && text[index + 1] === "-") {
      while (index < text.length && text[index] !== "\n") index++;
      statement += "\n";
      continue;
    }
    if (char === "'") {
      statement += char;
      if (quoted && text[index + 1] === "'") {
        statement += text[++index];
        continue;
      }
      quoted = !quoted;
      continue;
    }
    if (char === ";" && !quoted) {
      if (statement.trim()) result.push(statement.trim());
      statement = "";
    } else statement += char;
  }
  if (quoted) throw new Error("SQL literal belum ditutup");
  if (statement.trim()) result.push(statement.trim());
  return result;
}
export async function runSqlFile(connection, name) {
  const commands = splitSql(
    await readFile(new URL(`../db/${name}`, import.meta.url), "utf8"),
  );
  for (const sql of commands)
    await connection.execute(sql, {}, { autoCommit: false });
  return commands.length;
}
export function confirmLab(config, args = process.argv.slice(2)) {
  const user = config.db.user.toUpperCase();
  if (
    !["ALP_DEV", "BNI_LAB"].includes(user) ||
    !args.includes(`--confirm=${user}`)
  ) {
    throw new Error(
      "Operasi schema lab memerlukan --confirm=ALP_DEV atau --confirm=BNI_LAB yang sama dengan DB_USER",
    );
  }
}
