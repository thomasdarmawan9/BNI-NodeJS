import http from "node:http";
import { randomUUID } from "node:crypto";
import { getJson, CircuitBreaker } from "../src/resilience/client.js";
let calls = 0;
const server = http.createServer((req, res) => {
  calls++;
  res.setHeader("content-type", "application/json");
  if (calls < 3) {
    res.writeHead(503);
    res.end('{"error":"temporary"}');
  } else
    res.end(
      JSON.stringify({
        status: "AKTIF",
        correlationId: req.headers["x-request-id"],
      }),
    );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
try {
  const result = await getJson("http://127.0.0.1:" + server.address().port, {
    correlationId: randomUUID(),
    breaker: new CircuitBreaker(),
    retries: 2,
  });
  console.log(
    "GET antar-service, timeout + retry terbatas:",
    result,
    "jumlah panggilan:",
    calls,
  );
} finally {
  await new Promise((resolve) => server.close(resolve));
}
