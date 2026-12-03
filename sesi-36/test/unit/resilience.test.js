import { it, expect, jest } from "@jest/globals";
import { CircuitBreaker, getJson } from "../../src/resilience/client.js";
it("retry GET menggunakan backoff, jitter dan correlation ID", async () => {
  const fetchImpl = jest
    .fn()
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  const sleep = jest.fn().mockResolvedValue();
  await expect(
    getJson("http://local", {
      fetchImpl,
      sleep,
      random: () => 0.5,
      correlationId: "req-1",
    }),
  ).resolves.toEqual({ ok: true });
  expect(sleep.mock.calls).toEqual([[50], [100]]);
  expect(fetchImpl).toHaveBeenCalledTimes(3);
  expect(fetchImpl.mock.calls[0][1]).toMatchObject({
    method: "GET",
    headers: { "X-Request-Id": "req-1" },
  });
});
it("4xx tidak di-retry; retry dibatasi; opsi invalid ditolak", async () => {
  const fetchImpl = jest.fn().mockResolvedValue({ ok: false, status: 404 });
  await expect(getJson("http://local", { fetchImpl })).rejects.toThrow("404");
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  await expect(
    getJson("http://local", { fetchImpl, retries: 4 }),
  ).rejects.toThrow("INVALID_RETRY");
  await expect(
    getJson("http://local", { fetchImpl, timeoutMs: 0 }),
  ).rejects.toThrow("INVALID_RETRY");
  await expect(
    getJson("http://local", {
      fetchImpl: async () => {
        throw new Error("down");
      },
      retries: 0,
    }),
  ).rejects.toThrow("down");
});
it("circuit open, probe dibatasi satu, lalu pulih", async () => {
  let time = 0;
  const b = new CircuitBreaker({
    threshold: 1,
    cooldownMs: 100,
    now: () => time,
  });
  await expect(
    b.run(async () => {
      throw new Error("down");
    }),
  ).rejects.toThrow("down");
  await expect(b.run(async () => 42)).rejects.toThrow("CIRCUIT_OPEN");
  time = 100;
  let resolve;
  const probe = b.run(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  await expect(b.run(async () => 42)).rejects.toThrow("CIRCUIT_OPEN");
  resolve(42);
  await expect(probe).resolves.toBe(42);
  await expect(b.run(async () => 43)).resolves.toBe(43);
});
it("half-open gagal akan membuka circuit kembali; client dapat memakai breaker", async () => {
  let time = 0;
  const b = new CircuitBreaker({
    threshold: 1,
    cooldownMs: 10,
    now: () => time,
  });
  await expect(
    b.run(async () => {
      throw new Error("down");
    }),
  ).rejects.toThrow();
  time = 10;
  await expect(
    b.run(async () => {
      throw new Error("still down");
    }),
  ).rejects.toThrow();
  await expect(
    getJson("http://local", {
      breaker: b,
      fetchImpl: async () => ({ ok: true, json: async () => 1 }),
    }),
  ).rejects.toThrow("CIRCUIT_OPEN");
});
