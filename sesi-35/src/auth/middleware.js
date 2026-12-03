import { AppError } from "../errors.js";
export const unauthorized = () =>
  new AppError(401, "UNAUTHORIZED", "Token diperlukan");
export const forbidden = () => new AppError(403, "FORBIDDEN", "Akses ditolak");
export function verifyToken(auth, audit = () => {}) {
  return async (req, res, next) => {
    const header = req.get("Authorization") || "",
      match = /^Bearer ([^\s]+)$/i.exec(header);
    if (!match) return next(unauthorized());
    try {
      req.user = await auth.authenticated(match[1]);
      next();
    } catch (error) {
      audit({
        event: "invalid_token",
        requestId: req.requestId,
        kind: error.name,
      });
      next(
        new AppError(
          401,
          "INVALID_TOKEN",
          "Token tidak valid atau kedaluwarsa",
        ),
      );
    }
  };
}
export const requireRole =
  (...allowed) =>
  (req, res, next) => {
    if (!req.user) return next(unauthorized());
    if (!allowed.includes(req.user.role)) return next(forbidden());
    next();
  };
export function assertOwner(user, account) {
  if (
    user.role === "CUSTOMER" &&
    (user.customerId === null ||
      String(user.customerId) !== String(account.customerId))
  )
    throw forbidden();
}
