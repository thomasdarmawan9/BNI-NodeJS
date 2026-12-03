import { ZodError } from "zod";
import {
  UniqueConstraintError,
  ForeignKeyConstraintError,
  ValidationError,
} from "sequelize";
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}
export const missing = () =>
  new AppError(404, "NOT_FOUND", "Data tidak ditemukan");
export function normalize(error) {
  if (error instanceof AppError) return error;
  if (error instanceof UniqueConstraintError) {
    const fields = {
      CIF_NO: "cifNo",
      EMAIL: "email",
      ACCOUNT_NO: "accountNo",
      SKU: "sku",
      CUSTOMER_NAME: "customerName",
      USERNAME: "username",
    };
    const columns = Array.isArray(error.fields)
      ? error.fields
      : Object.keys(error.fields || {});
    const key = columns[0],
      field = fields[key] || key;
    return new AppError(
      409,
      "DUPLICATE",
      "Data sudah terdaftar",
      field ? [{ field, issue: "unique" }] : undefined,
    );
  }
  if (error instanceof ForeignKeyConstraintError) {
    if (error.parent?.errorNum) return normalize(error.parent);
    return new AppError(400, "VALIDATION_ERROR", "Referensi tidak ditemukan");
  }
  if (error instanceof ValidationError)
    return new AppError(400, "VALIDATION_ERROR", "Input tidak valid");
  if (error instanceof ZodError)
    return new AppError(
      400,
      "VALIDATION_ERROR",
      "Input tidak valid",
      error.issues.map((x) => ({
        field: x.path.join("."),
        issue: x.params?.issue || x.code,
      })),
    );
  if (error.type === "entity.parse.failed")
    return new AppError(400, "VALIDATION_ERROR", "JSON tidak valid");
  if (error.type === "entity.too.large")
    return new AppError(413, "PAYLOAD_TOO_LARGE", "Body terlalu besar");
  const fields = {
    UQ_CUSTOMERS_CIF: "cifNo",
    UQ_CUSTOMERS_EMAIL: "email",
    UQ_ACCOUNTS_NO: "accountNo",
    UQ_MKT_PRODUCTS_SKU: "sku",
  };
  if (error.errorNum === 1) {
    const key = Object.keys(fields).find((k) =>
      error.message?.toUpperCase().includes(k),
    );
    return new AppError(
      409,
      "DUPLICATE",
      "Data sudah terdaftar",
      key ? [{ field: fields[key], issue: "unique" }] : undefined,
    );
  }
  if (error.errorNum === 2292)
    return new AppError(
      409,
      error.message?.includes("FK_ACCOUNTS_CUSTOMER")
        ? "CUSTOMER_HAS_ACCOUNTS"
        : "HAS_RELATED_DATA",
      "Data masih mempunyai relasi",
    );
  if (error.errorNum === 2291)
    return new AppError(400, "VALIDATION_ERROR", "Referensi tidak ditemukan");
  return new AppError(500, "INTERNAL_ERROR", "Terjadi kesalahan pada server");
}
export function errorHandler(logger = console) {
  return (error, req, res, next) => {
    if (res.headersSent) return next(error);
    const e = normalize(error);
    if (e.status === 500) logger.error(error);
    res.status(e.status).json({
      error: {
        code: e.code,
        message: e.message,
        ...(e.details ? { details: e.details } : {}),
      },
    });
  };
}
