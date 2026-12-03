import { runtime } from "../src/runtime.js";
import { exercise } from "../test/scenarios.js";
const r = await runtime({ demo: false });
try {
  await exercise(r);
} finally {
  await r.close();
}
