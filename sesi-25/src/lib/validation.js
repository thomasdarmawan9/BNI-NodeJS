// PPT slide 32: uang memakai integer Rupiah, bukan string atau pecahan.
export function validateAmount(amount, max) {
  if (!Number.isSafeInteger(max) || max <= 0) {
    throw new Error('TRANSFER_LIMIT tidak valid');
  }
  if (!Number.isSafeInteger(amount)) return { ok: false, code: 'NOT_INTEGER' };
  if (amount <= 0) return { ok: false, code: 'NOT_POSITIVE' };
  if (amount > max) return { ok: false, code: 'OVER_LIMIT' };
  return { ok: true };
}
