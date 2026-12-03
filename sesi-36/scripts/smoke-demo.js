import { runtime, listen } from "../src/runtime.js";
import { smoke } from "../src/operations/smoke.js";
import { DEMO_PASSWORD } from "../src/auth/seed.js";
const r = await runtime({ logger: {} }),
  h = await listen(r.app);
try {
  await smoke(h.url, {
    username: "demo.rina",
    password: DEMO_PASSWORD,
    accountId: 1,
    allowDemo: true,
  });
} finally {
  await h.close();
  await r.close();
}
