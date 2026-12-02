import { AppError } from '../errors.js';

const parserErrors = {
  'entity.parse.failed': [400, 'VALIDATION_ERROR'],
  'entity.too.large': [413, 'BODY_TOO_LARGE'],
  'parameters.too.many': [413, 'TOO_MANY_PARAMETERS'],
  'charset.unsupported': [415, 'UNSUPPORTED_CHARSET'],
  'encoding.unsupported': [415, 'UNSUPPORTED_ENCODING'],
  'request.aborted': [400, 'REQUEST_ABORTED'],
};
const messages = {
  VALIDATION_ERROR: 'Input tidak valid', INVALID_PAGING: 'Pagination tidak valid',
  INVALID_SORT: 'Pilihan sort tidak valid', CHANNEL_NOT_ALLOWED: 'Channel tidak diizinkan',
  UNSUPPORTED_MEDIA_TYPE: 'Gunakan Content-Type yang didukung',
  UNSUPPORTED_CHARSET: 'Charset tidak didukung', UNSUPPORTED_ENCODING: 'Encoding tidak didukung',
  BODY_TOO_LARGE: 'Ukuran body melewati batas', TOO_MANY_PARAMETERS: 'Parameter form terlalu banyak',
  NOT_FOUND: 'Route tidak ditemukan', ACCOUNT_NOT_FOUND: 'Rekening tujuan tidak ditemukan',
  ACCOUNT_BLOCKED: 'Rekening tujuan diblokir', INSUFFICIENT_FUNDS: 'Saldo simulasi tidak cukup',
  LIMIT_EXCEEDED: 'Nominal melewati limit simulasi', INTERNAL_ERROR: 'Terjadi kesalahan internal',
  UNAUTHORIZED: 'Authentication diperlukan', FORBIDDEN: 'Akses ditolak', CONFLICT: 'State bertentangan',
  TOO_MANY_REQUESTS: 'Terlalu banyak request', RATE_UNAVAILABLE: 'Layanan kurs simulasi tidak tersedia',
};

export function errorHandler(logger) {
  return (error, req, res, next) => {
    if (res.headersSent) return next(error);
    let status = 500;
    let code = 'INTERNAL_ERROR';
    let details;
    if (error instanceof AppError) {
      status = error.status; code = error.code; details = error.details;
    } else if (Object.hasOwn(parserErrors, error.type ?? '')) {
      [status, code] = parserErrors[error.type];
      if (error.type === 'entity.parse.failed') details = [{ field: 'body' }];
    } else if (error instanceof URIError) {
      status = 400; code = 'BAD_REQUEST';
    } else if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
      status = error.status; code = 'BAD_REQUEST';
    }
    if (status >= 500) {
      logger.error({ requestId: req.requestId, name: error.name, stack: error.stack });
      // Operational 503 yang dikenal tetap punya code stabil; bug 500 disamarkan.
      if (!(error instanceof AppError) || status === 500) { code = 'INTERNAL_ERROR'; details = undefined; }
    }
    res.locals.errorCode = code;
    res.status(status).json({ error: {
      code, message: messages[code] ?? 'Permintaan tidak dapat diproses',
      ...(details ? { details } : {}), requestId: req.requestId,
    } });
  };
}
