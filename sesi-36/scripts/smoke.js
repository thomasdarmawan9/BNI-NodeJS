import { smoke } from "../src/operations/smoke.js";
try {
  const base = process.argv[2] || process.env.SMOKE_BASE_URL;
  if (!base)
    throw new Error("Berikan base URL: npm run smoke -- https://domain-api");
  await smoke(base, {
    username: process.env.SMOKE_USERNAME,
    password: process.env.SMOKE_PASSWORD,
    accountId: process.env.SMOKE_ACCOUNT_ID,
    allowDemo: process.argv.includes("--demo"),
  });
} catch (error) {
  console.error("SMOKE_FAILED:", error.message);
  process.exitCode = 1;
}
