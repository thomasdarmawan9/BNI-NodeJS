import { beforeAll, afterAll, describe, it, expect } from "@jest/globals";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { runtime } from "../../src/runtime.js";
import { DEMO_PASSWORD } from "../../src/auth/seed.js";
import { cents } from "../../src/fixture.js";
let r, customer, admin, teller;
beforeAll(async () => {
  r = await runtime({ logger: {} });
  for (const [name, assign] of [
    [
      "demo.rina",
      (v) => {
        customer = v;
      },
    ],
    [
      "demo.admin",
      (v) => {
        admin = v;
      },
    ],
    [
      "demo.teller",
      (v) => {
        teller = v;
      },
    ],
  ]) {
    const res = await request(r.app)
      .post("/auth/login")
      .send({ username: name, password: DEMO_PASSWORD })
      .expect(200);
    assign(res.body.accessToken);
  }
});
afterAll(async () => {
  await r?.close();
});
const send = (token, body, key) => {
  const req = request(r.app)
    .post("/api/transfers")
    .set("Authorization", "Bearer " + token);
  if (key) req.set("Idempotency-Key", key);
  return req.send(body);
};
const body = { fromAccountId: 1, toAccountId: 2, amount: "100.25" };
describe("Jest + Supertest dengan Express dan database SQLite nyata", () => {
  it("health/readiness, liveness, Swagger dan security header", async () => {
    const health = await request(r.app).get("/health").expect(200);
    expect(health.body).toMatchObject({
      status: "ok",
      db: "up",
      mode: "orm-sqlite",
    });
    await request(r.app).get("/live").expect(200);
    await request(r.app).get("/docs/").expect(200);
    expect(health.headers["x-content-type-options"]).toBe("nosniff");
    expect(health.headers["x-powered-by"]).toBeUndefined();
  });
  it("401 tanpa JWT, token palsu, role salah, ownership ditolak", async () => {
    const noToken = await request(r.app).get("/api/accounts/1").expect(401);
    expect(noToken.body.error.code).toBe("UNAUTHORIZED");
    await request(r.app)
      .get("/api/accounts/1")
      .set("Authorization", "Bearer rusak")
      .expect(401);
    await send(admin, body).expect(403);
    await request(r.app)
      .get("/api/accounts/3")
      .set("Authorization", "Bearer " + customer)
      .expect(403);
    const before = await r.repo.account(3);
    await send(customer, { ...body, fromAccountId: 3 }, randomUUID()).expect(
      403,
    );
    expect(await r.repo.account(3)).toEqual(before);
  });
  it.each([-1, "-1", "0", "1.001"])(
    "validasi nominal %p memberi 400",
    async (amount) => {
      const res = await send(customer, { ...body, amount }).expect(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    },
  );
  it("409 batas limit dan saldo, 404 rekening tidak ada, 400 key invalid", async () => {
    expect(
      (await send(customer, { ...body, amount: "25000000.01" }).expect(409))
        .body.error.code,
    ).toBe("LIMIT_EXCEEDED");
    expect(
      (await send(customer, { ...body, amount: "25000000.00" }).expect(409))
        .body.error.code,
    ).toBe("INSUFFICIENT_BALANCE");
    await send(customer, { ...body, toAccountId: 999999 }, randomUUID()).expect(
      404,
    );
    await send(customer, body, "invalid key").expect(400);
  });
  it("retry key sama tidak memindahkan saldo dua kali, termasuk concurrent", async () => {
    const key = randomUUID(),
      before = cents((await r.repo.account(1)).balance),
      count = await r.repo.models.Transaction.count();
    const [a, b] = await Promise.all([
      send(customer, body, key).expect(201),
      send(customer, body, key).expect(201),
    ]);
    expect(a.body).toEqual(b.body);
    expect(cents((await r.repo.account(1)).balance)).toBe(before - 10025n);
    expect(await r.repo.models.Transaction.count()).toBe(count + 2);
    const conflict = await send(
      customer,
      { ...body, amount: "1.00" },
      key,
    ).expect(409);
    expect(conflict.body.error.code).toBe("IDEMPOTENCY_CONFLICT");
    await send(teller, body, key).expect(201); // Key di-scope per user, bukan global.
  });
  it("rollback membatalkan saldo, mutasi dan key; retry sesudah gagal boleh sukses", async () => {
    const user = await r.auth.User.findOne({
        where: { username: "demo.rina" },
      }),
      key = randomUUID(),
      before = await r.repo.account(1);
    await expect(
      r.transfers.execute(user, body, key, {
        afterFirstMutation: () => {
          throw new Error("rollback-test");
        },
      }),
    ).rejects.toThrow("rollback-test");
    expect(await r.repo.account(1)).toEqual(before);
    expect(await r.Request.count({ where: { userId: user.id, key } })).toBe(0);
    await r.transfers.execute(user, body, key);
    expect(await r.Request.count({ where: { userId: user.id, key } })).toBe(1);
  });
});
