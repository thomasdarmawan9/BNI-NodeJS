import { AppError } from "../errors.js";
export const LIMITS = Object.freeze({
  CUSTOMER: 25_000_000,
  TELLER: 100_000_000,
});
export function validateAmount(amount, limit) {
  if (!Number.isSafeInteger(amount)) return { ok: false, code: "NOT_INTEGER" };
  if (amount <= 0) return { ok: false, code: "NOT_POSITIVE" };
  if (amount > limit) return { ok: false, code: "OVER_LIMIT" };
  return { ok: true };
}
export function checkLimit(role, amountRupiah) {
  if (!(role in LIMITS))
    throw new AppError(403, "FORBIDDEN", "Role tidak boleh mentransfer");
  const valid = validateAmount(amountRupiah, LIMITS[role]);
  if (!valid.ok)
    throw new AppError(
      valid.code === "OVER_LIMIT" ? 409 : 400,
      valid.code === "OVER_LIMIT" ? "LIMIT_EXCEEDED" : valid.code,
      "Nominal melampaui aturan transfer",
    );
}
export function assertTransferLimit(role, amountCents) {
  if (!(role in LIMITS))
    throw new AppError(403, "FORBIDDEN", "Role tidak boleh mentransfer");
  if (typeof amountCents !== "bigint" || amountCents <= 0n)
    throw new AppError(400, "VALIDATION_ERROR", "Nominal harus positif");
  // Pembagian integer: ambang per transaksi tetap diperiksa hingga satu sen.
  const maximum = BigInt(LIMITS[role]) * 100n;
  if (amountCents > maximum)
    throw new AppError(
      409,
      "LIMIT_EXCEEDED",
      "Batas nominal per transaksi terlampaui",
    );
}
