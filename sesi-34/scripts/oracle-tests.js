import { runtime } from "../src/runtime.js";
import { randomBytes } from "node:crypto";
import { exerciseSecurity } from "../test/scenarios-security.js";
process.env.JWT_SECRET ||= randomBytes(32).toString("hex");
const r = await runtime({
  demo: false,
  logger: { info: () => {}, error: console.error },
});
try {
  await exerciseSecurity(r);
} finally {
  await r.close();
}
