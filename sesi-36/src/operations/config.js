export function operationalConfig({ demo = false, env = process.env } = {}) {
  const integer = (name, fallback, min, max) => {
    const value = Number(env[name] ?? fallback);
    if (!Number.isInteger(value) || value < min || value > max)
      throw new Error("Konfigurasi " + name + " tidak valid");
    return value;
  };
  if (!demo) {
    const required = [
      "DB_USER",
      "DB_PASSWORD",
      "DB_CONNECT_STRING",
      "JWT_SECRET",
    ];
    const absent = required.filter(
      (name) => !env[name] || env[name].startsWith("ISI_"),
    );
    if (absent.length)
      throw new Error("Environment belum lengkap: " + absent.join(", "));
  }
  return {
    host: env.HOST || "127.0.0.1",
    port: integer("PORT", 3036, 0, 65535),
    healthTimeout: integer("HEALTH_TIMEOUT_MS", 2000, 50, 10000),
    shutdownTimeout: integer("SHUTDOWN_TIMEOUT_MS", 10000, 100, 60000),
    version: env.APP_VERSION || "local",
  };
}
