export class AppError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
export function parseId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new AppError(400, 'VALIDATION_ERROR', 'id harus bilangan bulat positif');
  }
  return Number(value);
}
export function filter(value, name, max = 100) {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new AppError(400, 'VALIDATION_ERROR', `${name} tidak valid`);
  return value.trim();
}
export const notFound = (what) => { throw new AppError(404, 'NOT_FOUND', `${what} tidak ditemukan`); };
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const unavailable = /^(NJS|DPI)-/.test(error.code ?? '');
  const status = error instanceof AppError ? error.status : unavailable ? 503 : 500;
  res.status(status).json({ error: {
    code: error instanceof AppError ? error.code : status === 503 ? 'DB_UNAVAILABLE' : 'INTERNAL_ERROR',
    message: error instanceof AppError ? error.message : 'Layanan database tidak dapat memproses permintaan',
  } });
}
