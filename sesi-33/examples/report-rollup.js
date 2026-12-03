import { QueryTypes } from "sequelize";
import { runtime } from "../src/runtime.js";
const r = await runtime({ demo: false, layer: "orm" });
try {
  const rows = await r.repo.sequelize.query(
    "SELECT category AS \"category\",CAST(SUM(amount) AS NUMBER(17,2)) AS \"amount\" FROM transactions WHERE txn_at >= TO_TIMESTAMP_TZ($monthStart,'YYYY-MM-DD HH24:MI:SS TZH:TZM') AND txn_at < TO_TIMESTAMP_TZ($monthEnd,'YYYY-MM-DD HH24:MI:SS TZH:TZM') GROUP BY ROLLUP(category)",
    {
      bind: {
        monthStart: "2026-03-01 00:00:00 +07:00",
        monthEnd: "2026-04-01 00:00:00 +07:00",
      },
      type: QueryTypes.SELECT,
    },
  );
  console.log(
    "ROLLUP Oracle: category null adalah total, amount tetap string",
    rows,
  );
} finally {
  await r.repo.close();
}
