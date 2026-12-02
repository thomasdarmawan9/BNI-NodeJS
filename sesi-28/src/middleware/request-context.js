import { randomUUID } from 'node:crypto';

export function requestContext(req, res, next) {
  // Request ID dibuat server, bukan menyalin header client yang tidak dipercaya.
  req.requestId = randomUUID();
  res.set('X-Request-Id', req.requestId);
  next();
}
