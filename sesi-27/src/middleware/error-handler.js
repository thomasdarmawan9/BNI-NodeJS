import { BusinessError, InputError, NotFoundError } from '../errors.js';

export function errorHandler(logger) {
  // Empat parameter wajib agar Express mengenalinya sebagai error middleware.
  return (error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error instanceof InputError || error instanceof URIError ? 400
      : error instanceof NotFoundError ? 404 : error instanceof BusinessError ? 409 : 500;
    const code = status === 500 ? 'INTERNAL_ERROR' : error instanceof URIError ? 'INVALID_URL' : error.message;
    if (status === 500) logger.error('REQUEST_ERROR', { name: error.name });
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      return res.status(status).json({ error: { code } });
    }
    return res.status(status).render('error', { title: 'Permintaan tidak dapat diproses', code });
  };
}
