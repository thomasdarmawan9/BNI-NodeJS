import { runtime } from "../src/runtime.js";
import { exercise } from "../test/scenarios.js";
const r = await runtime({ demo: false });
try {
  await exercise(r.repo);
} finally {
  await r.repo.close();
}
