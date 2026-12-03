import { cents, money } from "./fixture.js";
export function toMoney(value) {
  const text = typeof value === "number" ? value.toFixed(2) : String(value);
  const normalized = text.startsWith(".") ? "0" + text : text;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) throw new Error("Format nominal tidak valid");
  return match[1] + "." + (match[2] || "").padEnd(2, "0");
}
export function toWib(value) {
  const date = value instanceof Date ? value : new Date(value);
  return (
    new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 19) + "+07:00"
  );
}
export const customerDto = (r) => {
  const c = r.toJSON();
  delete c.branch;
  return { ...c, createdAt: toWib(c.createdAt) };
};
export const accountDto = (r) => ({
  ...r.toJSON(),
  balance: toMoney(r.balance),
});
export const transactionDto = (r) => ({
  ...r.toJSON(),
  amount: toMoney(r.amount),
  txnAt: toWib(r.txnAt),
});
export const productDto = (r) => ({ ...r.toJSON(), price: toMoney(r.price) });
