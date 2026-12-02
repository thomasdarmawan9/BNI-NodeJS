import { AppError } from '../errors.js';

// PPT slide 17: ini demonstrasi middleware factory, bukan authentication.
export function requireChannel(...allowed) {
  return (req, res, next) => {
    if (!allowed.includes(req.get('X-Channel'))) return next(new AppError(403, 'CHANNEL_NOT_ALLOWED'));
    next();
  };
}
