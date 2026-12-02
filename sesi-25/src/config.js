// Default khusus latihan agar npm start langsung berjalan.
// Nilai env yang diberikan tetapi salah tetap menggagalkan startup.
export function loadConfig(env = process.env) {
  const limit = Number(env.TRANSFER_LIMIT ?? 25_000_000);
  if (!Number.isSafeInteger(limit) || limit <= 0) {
    throw new Error('TRANSFER_LIMIT tidak valid');
  }
  return Object.freeze({ limit });
}
