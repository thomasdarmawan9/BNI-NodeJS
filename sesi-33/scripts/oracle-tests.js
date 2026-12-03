import { runtime } from "../src/runtime.js";
import { exercise } from "../test/scenarios.js";
import { checkAlp } from "../challenge/check-alp.js";
const r = await runtime({ demo: false, layer: "orm" });
try {
  await exercise(r.repo);
  await checkAlp(r.repo);
} finally {
  await r.repo.close();
}
