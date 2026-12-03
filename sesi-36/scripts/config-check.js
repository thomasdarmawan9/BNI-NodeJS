import { operationalConfig } from "../src/operations/config.js";
import { authConfig } from "../src/auth/config.js";
import { oracleOptions } from "../src/operations/oracle-options.js";
operationalConfig({ demo: false });
authConfig({ demo: false });
oracleOptions();
console.log(
  "Configuration Oracle, JWT dan wallet tervalidasi. Nilai secret tidak ditampilkan.",
);
