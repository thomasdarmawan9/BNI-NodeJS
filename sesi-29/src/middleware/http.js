import { randomUUID } from 'node:crypto';
import { fail, DomainError } from '../errors.js';

const identities = new Map([
  ['demo-staff', { subject: 'staff-1', role: 'STAFF' }],
  ['demo-customer-7', { subject: 'customer-7', role: 'CUSTOMER', customerId: 7 }],
]);
export function context(req, res, next) {
  req.requestId = randomUUID();
  res.set({ 'X-Request-Id': req.requestId, 'X-Demo-Mode': 'true', 'Cache-Control': 'no-store' });
  next();
}
export function authenticate(req, res, next) {
  const match = /^Bearer (\S+)$/.exec(req.get('Authorization') ?? '');
  const principal = match ? identities.get(match[1]) : undefined;
  if (!principal) { res.set('WWW-Authenticate', 'Bearer realm="bni-demo"'); return fail('UNAUTHORIZED', 'Gunakan token demo pada README'); }
  req.actor = { ...principal };
  next();
}
export const media = (type) => (req, res, next) => {
  if (!req.is(type)) return fail('UNSUPPORTED_MEDIA_TYPE', `Gunakan ${type}`);
  next();
};
const statuses = {
  VALIDATION_ERROR: 400, UNAUTHORIZED: 401, FORBIDDEN: 403, NOT_FOUND: 404,
  UNSUPPORTED_MEDIA_TYPE: 415, CONFLICT: 409, CUSTOMER_HAS_ACCOUNTS: 409, CUSTOMER_INACTIVE: 409,
  IDEMPOTENCY_CONFLICT: 409, ACCOUNT_BLOCKED: 409, INSUFFICIENT_FUNDS: 409, LIMIT_EXCEEDED: 409,
  PRECONDITION_FAILED: 412, PRECONDITION_REQUIRED: 428,
};
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let code = error instanceof DomainError ? error.code : 'INTERNAL_ERROR';
  let status = statuses[code] ?? 500;
  if (error.type === 'entity.parse.failed') { status = 400; code = 'VALIDATION_ERROR'; }
  if (error.type === 'entity.too.large') { status = 413; code = 'BODY_TOO_LARGE'; }
  if (error instanceof URIError) { status = 400; code = 'VALIDATION_ERROR'; }
  res.status(status).json({ error: { code, message: status >= 500 ? 'Kesalahan internal' : error.message, requestId: req.requestId } });
}
