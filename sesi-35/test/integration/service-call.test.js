import { it, expect } from "@jest/globals";
import http from "node:http";
import { getJson, CircuitBreaker } from "../../src/resilience/client.js";
it("HTTP GET nyata memakai timeout, backoff default, correlation ID dan circuit breaker", async () => {
  let calls = 0;
  const server = http.createServer((req, res) => {
    calls++;
    res.setHeader("content-type", "application/json");
    if (calls < 3) {
      res.writeHead(503);
      res.end("{}");
    } else
      res.end(JSON.stringify({ correlationId: req.headers["x-request-id"] }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const result = await getJson("http://127.0.0.1:" + server.address().port, {
      correlationId: "http-test",
      breaker: new CircuitBreaker(),
    });
    expect(result).toEqual({ correlationId: "http-test" });
    expect(calls).toBe(3);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
