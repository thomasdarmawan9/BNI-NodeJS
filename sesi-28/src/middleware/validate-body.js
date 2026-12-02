import { AppError } from '../errors.js';

export function normalizeTransfer(req, res, next) {
  const raw = req.body;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return next();
  const normalized = { ...raw };
  // Konversi HANYA pada form. JSON amount string tetap ditolak.
  // Array, nilai kosong, pecahan dan exponent tidak dikonversi diam-diam.
  if (req.is('application/x-www-form-urlencoded') && typeof raw.amount === 'string' && /^\d+$/.test(raw.amount)) {
    normalized.amount = Number(raw.amount);
  }
  if (typeof raw.note === 'string') normalized.note = raw.note.trim();
  req.normalized = normalized;
  next();
}

export const validateBody = (rules) => (req, res, next) => {
  const body = req.normalized ?? req.body;
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return next(new AppError(400, 'VALIDATION_ERROR', [{ field: 'body' }]));
  }
  const fields = Object.keys(rules);
  const details = fields.filter((field) => !rules[field](body[field])).map((field) => ({ field }));
  if (details.length) return next(new AppError(400, 'VALIDATION_ERROR', details));
  // Allowlist: role, balance, status, sourceAccount dll dari client tidak masuk service.
  req.valid = Object.fromEntries(fields.filter((field) => Object.hasOwn(body, field))
    .map((field) => [field, body[field]]));
  next();
};
