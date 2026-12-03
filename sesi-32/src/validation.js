import { invalid } from "./errors.js";
export function id(value) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1)
    throw invalid("ID harus bilangan bulat positif");
  return n;
}
export function page(query = {}) {
  const allowed = ["page", "pageSize", "q", "sort", "hasAccounts"];
  if (Object.keys(query).some((k) => !allowed.includes(k)))
    throw invalid("Parameter tidak dikenal");
  const p = id(query.page ?? 1),
    size = id(query.pageSize ?? 10);
  if (size > 50 || p > 1000000) throw invalid("Batas pagination terlampaui");
  if (
    query.q !== undefined &&
    (typeof query.q !== "string" || query.q.length > 100)
  )
    throw invalid("Filter q tidak valid");
  if (
    query.hasAccounts !== undefined &&
    !["true", "false"].includes(query.hasAccounts)
  )
    throw invalid("hasAccounts harus true atau false");
  const sort = query.sort || "id";
  if (!["id", "fullName"].includes(sort)) throw invalid("Sort tidak diizinkan");
  return {
    page: p,
    pageSize: size,
    sort,
    q: query.q,
    hasAccounts: query.hasAccounts === "true",
  };
}
export function customerInput(body) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some(
      (k) => !["fullName", "email", "dailyLimit"].includes(k),
    )
  )
    throw invalid();
  if (
    typeof body.fullName !== "string" ||
    typeof body.email !== "string" ||
    !Number.isInteger(body.dailyLimit)
  )
    throw invalid("Nama, email, dan dailyLimit integer wajib diisi");
  return body;
}
export function amount(value) {
  if (
    typeof value !== "string" ||
    !/^\d{1,13}(\.\d{1,2})?$/.test(value) ||
    Number(value) <= 0
  )
    throw invalid(
      "amount harus string angka positif dengan maksimal 2 desimal",
    );
  const [a, b = ""] = value.split(".");
  return BigInt(a).toString() + "." + b.padEnd(2, "0");
}
export function transferInput(body) {
  if (
    !body ||
    Object.keys(body).some(
      (k) => !["fromAccountId", "toAccountId", "amount"].includes(k),
    )
  )
    throw invalid();
  const data = {
    fromAccountId: id(body.fromAccountId),
    toAccountId: id(body.toAccountId),
    amount: amount(body.amount),
  };
  if (data.fromAccountId === data.toAccountId)
    throw invalid("Rekening harus berbeda");
  return data;
}
export function money(value) {
  if (typeof value === "number") return value.toFixed(2); // SQLite demo: nilai fixture dibatasi.
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(String(value));
  if (!match) throw new Error("Format DECIMAL inattendu");
  return match[1] + "." + (match[2] || "").padEnd(2, "0");
}
