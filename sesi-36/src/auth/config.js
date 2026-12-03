import { randomBytes } from "node:crypto";
export function authConfig({ demo = false, env = process.env } = {}) {
  const secret =
    env.JWT_SECRET || (demo ? randomBytes(32).toString("hex") : "");
  if (secret.length < 32 || /^(ISI_|GANTI_|CHANGE_)/i.test(secret))
    throw new Error(
      "JWT_SECRET wajib diisi dengan secret acak minimal 32 karakter. Gunakan npm run env:init.",
    );
  return {
    secret,
    issuer: "account-api",
    audience: "account-api",
    expiresIn: 900,
    cost: 12,
    origins: (
      env.CORS_ORIGINS ||
      env.CORS_ORIGIN ||
      "http://localhost:5173,http://127.0.0.1:5173"
    )
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  };
}
