export function oracleOptions(env = process.env) {
  const required = ["DB_USER", "DB_PASSWORD", "DB_CONNECT_STRING"],
    absent = required.filter(
      (name) => !env[name] || env[name].startsWith("ISI_"),
    );
  if (absent.length)
    throw new Error("Environment belum lengkap: " + absent.join(", "));
  const options = {
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    connectString: env.DB_CONNECT_STRING,
  };
  if (env.DB_WALLET_PEM_BASE64) {
    const encoded = env.DB_WALLET_PEM_BASE64;
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0)
      throw new Error("DB_WALLET_PEM_BASE64 tidak valid");
    const pem = Buffer.from(encoded, "base64").toString("utf8");
    if (!pem.includes("-----BEGIN ") || !pem.includes("-----END "))
      throw new Error("DB_WALLET_PEM_BASE64 harus berisi PEM");
    if (!env.DB_WALLET_PASSWORD)
      throw new Error("DB_WALLET_PASSWORD diperlukan untuk wallet mTLS");
    options.walletContent = pem;
    options.walletPassword = env.DB_WALLET_PASSWORD;
  } else if (env.DB_WALLET_PASSWORD)
    throw new Error("DB_WALLET_PEM_BASE64 diperlukan untuk wallet mTLS");
  return options;
}
