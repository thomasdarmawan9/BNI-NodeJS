import {
  ValidationError,
  UniqueConstraintError,
  ForeignKeyConstraintError,
  OptimisticLockError,
} from "sequelize";
export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    Object.assign(this, { status, code });
  }
}
export const invalid = (message) =>
  new AppError(400, "VALIDATION_ERROR", message || "Input tidak valid");
export const missing = () =>
  new AppError(404, "NOT_FOUND", "Data tidak ditemukan");
export function normalize(error) {
  if (error instanceof AppError) return error;
  if (error instanceof UniqueConstraintError)
    return new AppError(409, "DUPLICATE", "Data sudah terdaftar");
  if (error instanceof ForeignKeyConstraintError)
    return new AppError(409, "RELATION_CONFLICT", "Relasi data tidak valid");
  if (error instanceof OptimisticLockError)
    return new AppError(
      409,
      "VERSION_CONFLICT",
      "Data telah diubah oleh proses lain",
    );
  if (error instanceof ValidationError || error.type === "entity.parse.failed")
    return invalid("Validasi model atau JSON gagal");
  if (error.type === "entity.too.large")
    return new AppError(413, "PAYLOAD_TOO_LARGE", "Body terlalu besar");
  return new AppError(500, "INTERNAL_ERROR", "Terjadi kesalahan pada server");
}
