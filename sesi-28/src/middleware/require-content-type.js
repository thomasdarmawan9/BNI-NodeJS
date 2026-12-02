import { AppError } from '../errors.js';

export function requireContentType(...types) {
  return (req, res, next) => {
    if (!req.is(types)) return next(new AppError(415, 'UNSUPPORTED_MEDIA_TYPE'));
    next();
  };
}
