import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runtime, listen } from "../src/runtime.js";
const r = await runtime({ demo: !process.argv.includes("--oracle") }),
  h = await listen(r.app);
try {
  for (let round = 1; round <= 2; round++)
    for (const folder of ["Core", "Lab"]) {
      console.log("Bruno " + folder + " putaran " + round);
      await new Promise((resolve, reject) => {
        const child = spawn(
          process.execPath,
          [
            fileURLToPath(
              new URL(
                "../node_modules/@usebruno/cli/bin/bru.js",
                import.meta.url,
              ),
            ),
            "run",
            folder,
            "-r",
            "--env",
            "local",
            "--env-var",
            "baseUrl=" + h.url,
            "--noproxy",
          ],
          {
            cwd: fileURLToPath(new URL("../bruno", import.meta.url)),
            stdio: "inherit",
          },
        );
        child.on("error", reject);
        child.on("exit", (code) =>
          code === 0 ? resolve() : reject(new Error("Bruno exit " + code)),
        );
      });
    }
} finally {
  await h.close();
  await r.repo.close();
}
