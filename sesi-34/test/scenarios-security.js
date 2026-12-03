import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { listen } from "../src/runtime.js";
import { createApp } from "../src/app.js";
import { DEMO_PASSWORD } from "../src/auth/seed.js";
export async function exerciseSecurity(
  r,
  run = async (name, fn) => {
    await fn();
    console.log("Lulus: " + name);
  },
) {
  const h = await listen(r.app),
    auth = r.auth,
    User = auth.User,
    tokens = {},
    users = {},
    createdUsers = [],
    createdCustomers = [];
  const ownName = "uji-" + randomUUID(),
    password = "Secure-Passphrase!2026";
  let newUser;
  async function req(
    path,
    {
      method = "GET",
      body,
      token,
      status = 200,
      headers = {},
      url = h.url,
    } = {},
  ) {
    const response = await fetch(url + path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...headers,
      },
      ...(body !== undefined
        ? { body: typeof body === "string" ? body : JSON.stringify(body) }
        : {}),
    });
    const text = await response.text(),
      data = text ? JSON.parse(text) : null;
    assert.equal(response.status, status, path + ": " + text);
    return { response, data };
  }
  try {
    await run(
      "bcrypt cost 12, salt unik, register allowlist dan batas UTF-8",
      async () => {
        const rows = await User.scope("credentials").findAll();
        const seed = rows.filter((x) => x.username.startsWith("demo."));
        assert.equal(seed.length, 4);
        assert.equal(new Set(seed.map((x) => x.passwordHash)).size, 4);
        for (const u of seed) {
          assert.match(u.passwordHash, /^\$2[ab]\$12\$/);
          users[u.username] = u;
        }
        const created = await req("/auth/register", {
          method: "POST",
          body: { username: ownName, password },
          status: 201,
        });
        newUser = created.data;
        createdUsers.push(newUser.id);
        assert.deepEqual(Object.keys(newUser).sort(), ["id", "username"]);
        assert.equal((await User.findByPk(newUser.id)).role, "CUSTOMER");
        assert.equal((await User.findByPk(newUser.id)).customerId, null);
        await req("/auth/register", {
          method: "POST",
          body: { username: ownName, password },
          status: 409,
        });
        for (const body of [
          { username: "badrole", password, role: "ADMIN" },
          { username: "badlink", password, customerId: 1 },
          { username: "tooshort", password: "12345678901234" },
          { username: "unicode72", password: "😀".repeat(19) },
        ])
          await req("/auth/register", { method: "POST", body, status: 400 });
      },
    );
    await run(
      "login generik, access token 900 detik, payload minimal",
      async () => {
        for (const username of [
          "demo.admin",
          "demo.teller",
          "demo.rina",
          "demo.dewi",
          ownName,
        ]) {
          const { data } = await req("/auth/login", {
            method: "POST",
            body: {
              username,
              password: username === ownName ? password : DEMO_PASSWORD,
            },
          });
          assert.equal(data.expiresIn, 900);
          tokens[username] = data.accessToken;
          const decoded = jwt.decode(data.accessToken);
          assert.equal(decoded.exp - decoded.iat, 900);
          assert.deepEqual(Object.keys(decoded).sort(), [
            "aud",
            "exp",
            "iat",
            "iss",
            "jti",
            "role",
            "sub",
          ]);
        }
        const a = await req("/auth/login", {
          method: "POST",
          body: { username: "demo.rina", password: "Password-Salah!2026" },
          status: 401,
        });
        const b = await req("/auth/login", {
          method: "POST",
          body: {
            username: "tidak.terdaftar",
            password: "Password-Salah!2026",
          },
          status: 401,
        });
        assert.deepEqual(a.data.error, b.data.error);
      },
    );
    await run(
      "verifikasi signature, expiry, nbf, alg, issuer, audience dan claims wajib",
      async () => {
        await req("/api/accounts/1", { status: 401 });
        const token = tokens["demo.rina"],
          pieces = token.split(".");
        pieces[2] = (pieces[2][0] === "A" ? "B" : "A") + pieces[2].slice(1);
        const base = { role: "CUSTOMER" },
          opts = {
            subject: String(users["demo.rina"].id),
            issuer: r.config.issuer,
            audience: r.config.audience,
            expiresIn: 900,
            algorithm: "HS256",
            jwtid: randomUUID(),
          };
        const invalid = [
          pieces.join("."),
          "rusak",
          jwt.sign(base, "Secret-lain-yang-panjang-sekali-2026", opts),
          jwt.sign(base, r.config.secret, { ...opts, expiresIn: -60 }),
          jwt.sign(base, r.config.secret, { ...opts, notBefore: 60 }),
          jwt.sign(base, r.config.secret, { ...opts, issuer: "layanan-lain" }),
          jwt.sign(base, r.config.secret, {
            ...opts,
            audience: "layanan-lain",
          }),
          jwt.sign(base, "", { ...opts, algorithm: "none" }),
          jwt.sign(base, r.config.secret, {
            subject: opts.subject,
            issuer: opts.issuer,
            audience: opts.audience,
            algorithm: "HS256",
          }),
        ];
        for (const token of invalid)
          await req("/api/accounts/1", { token, status: 401 });
        await req("/api/accounts/1", {
          headers: { Authorization: "Bearer " + token + " tambahan" },
          status: 401,
        });
        await req("/api/route-baru-yang-belum-ada", { status: 401 });
      },
    );
    await run("matriks ADMIN/TELLER/CUSTOMER dan CRUD sesuai PPT", async () => {
      const admin = tokens["demo.admin"],
        teller = tokens["demo.teller"],
        rina = tokens["demo.rina"];
      await req("/api/customers", { token: admin });
      await req("/api/customers", { token: teller });
      await req("/api/customers", { token: rina, status: 403 });
      await req("/api/reports/branch-balances", { token: admin });
      await req("/api/reports/branch-balances", { token: teller, status: 403 });
      await req("/api/reports/branch-balances", { token: rina, status: 403 });
      const input = {
        fullName: "Customer Security",
        email: randomUUID() + "@uji.test",
        phone: null,
        segment: "UMKM",
        branchId: 1,
      };
      await req("/api/customers", {
        method: "POST",
        token: rina,
        body: input,
        status: 403,
      });
      const { data: customer } = await req("/api/customers", {
        method: "POST",
        token: teller,
        body: input,
        status: 201,
      });
      createdCustomers.push(customer.id);
      await req("/api/customers/" + customer.id, {
        method: "PUT",
        token: teller,
        body: { ...input, fullName: "Customer Diubah" },
      });
      await req("/api/customers/" + customer.id, {
        method: "DELETE",
        token: teller,
        status: 403,
      });
      await req("/api/customers/" + customer.id, {
        method: "DELETE",
        token: admin,
        status: 204,
      });
      createdCustomers.pop();
      const transfer = { fromAccountId: 1, toAccountId: 2, amount: "0.25" };
      await req("/api/transfers", {
        method: "POST",
        token: admin,
        body: transfer,
        status: 403,
      });
      await req("/api/transfers", {
        method: "POST",
        token: teller,
        body: transfer,
        status: 201,
      });
    });
    await run(
      "ownership detail, mutasi, daftar rekening dan transfer di dalam transaksi",
      async () => {
        const token = tokens["demo.rina"];
        await req("/api/accounts/1", { token });
        await req("/api/accounts/1/transactions", { token });
        await req("/api/customers/1/accounts", { token });
        await req("/api/accounts/3", { token, status: 403 });
        await req("/api/accounts/3/transactions", { token, status: 403 });
        await req("/api/customers/2/accounts", { token, status: 403 });
        await req("/api/accounts/1", { token: tokens[ownName], status: 403 });
        const before = await r.repo.account(3),
          count = await r.repo.models.Transaction.count();
        await req("/api/transfers", {
          method: "POST",
          token,
          body: { fromAccountId: 3, toAccountId: 1, amount: "1.00" },
          status: 403,
        });
        assert.deepEqual(await r.repo.account(3), before);
        assert.equal(await r.repo.models.Transaction.count(), count);
        await req("/api/transfers", {
          method: "POST",
          token,
          body: { fromAccountId: 1, toAccountId: 2, amount: "0.25" },
          status: 201,
        });
        await req("/api/transfers", {
          method: "POST",
          token,
          body: {
            fromAccountId: 1,
            toAccountId: 2,
            amount: "0.25",
            customerId: 2,
          },
          status: 400,
        });
      },
    );
    await run(
      "kelola user hanya ADMIN; link, role dan status dibaca ulang pada token lama",
      async () => {
        const admin = tokens["demo.admin"];
        await req("/api/users", { token: tokens["demo.teller"], status: 403 });
        const list = (await req("/api/users", { token: admin })).data;
        assert.ok(
          list.every((x) => !("passwordHash" in x) && !("password" in x)),
        );
        await req("/api/users/" + newUser.id, {
          method: "PUT",
          token: admin,
          body: { role: "CUSTOMER", customerId: 2, isActive: 1 },
        });
        await req("/api/accounts/3", { token: tokens[ownName] });
        const rina = users["demo.rina"];
        try {
          await req("/api/users/" + rina.id, {
            method: "PUT",
            token: admin,
            body: { role: "TELLER", customerId: null, isActive: 1 },
          });
          await req("/api/customers", { token: tokens["demo.rina"] });
          await req("/api/users/" + rina.id, {
            method: "PUT",
            token: admin,
            body: { role: "CUSTOMER", customerId: 1, isActive: 0 },
          });
          await req("/api/accounts/1", {
            token: tokens["demo.rina"],
            status: 401,
          });
        } finally {
          await User.update(
            { role: "CUSTOMER", customerId: 1, isActive: 1 },
            { where: { id: rina.id } },
          );
        }
        await req("/api/users/" + newUser.id, {
          method: "PUT",
          token: admin,
          body: { role: "CUSTOMER", customerId: 999999, isActive: 1 },
          status: 400,
        });
      },
    );
    await run(
      "header, CORS allowlist, body limit, JSON dan request ID",
      async () => {
        const allowed = await req("/api/accounts/1", {
          token: tokens["demo.rina"],
          headers: { Origin: "http://localhost:5173" },
        });
        assert.equal(
          allowed.response.headers.get("access-control-allow-origin"),
          "http://localhost:5173",
        );
        assert.equal(
          allowed.response.headers.get("x-content-type-options"),
          "nosniff",
        );
        assert.ok(!allowed.response.headers.has("x-powered-by"));
        assert.match(
          allowed.response.headers.get("x-request-id"),
          /^[a-f0-9-]{36}$/,
        );
        const other = await req("/api/accounts/1", {
          token: tokens["demo.rina"],
          headers: { Origin: "https://asing.example" },
        });
        assert.equal(
          other.response.headers.get("access-control-allow-origin"),
          null,
        );
        await req("/api/transfers", {
          method: "POST",
          token: tokens["demo.rina"],
          body: '{"bad":',
          status: 400,
        });
        await req("/api/transfers", {
          method: "POST",
          token: tokens["demo.rina"],
          body: { data: "x".repeat(33000) },
          status: 413,
        });
      },
    );
    await run(
      "login keenam dibatasi 429, spoof X-Forwarded-For tidak melewati limit",
      async () => {
        const isolated = await listen(
          createApp(r.repo, r.auth, r.config, { logger: {}, audit: () => {} }),
        );
        try {
          for (let i = 0; i < 5; i++)
            await req("/auth/login", {
              url: isolated.url,
              method: "POST",
              body: { username: "unknown.rate", password },
              status: 401,
            });
          const limited = await req("/auth/login", {
            url: isolated.url,
            method: "POST",
            body: { username: "unknown.rate", password },
            headers: { "X-Forwarded-For": "198.51.100.5" },
            status: 429,
          });
          assert.equal(limited.data.error.code, "RATE_LIMITED");
          assert.ok(limited.response.headers.has("ratelimit"));
        } finally {
          await isolated.close();
        }
      },
    );
    console.log(
      "Sesi 34 " +
        r.repo.kind +
        ": bcrypt, JWT, RBAC, ownership, CORS, rate limit dan audit lulus",
    );
  } finally {
    for (const id of createdUsers) await User.destroy({ where: { id } });
    for (const id of createdCustomers) await r.repo.deleteCustomer(id);
    await h.close();
  }
  return tokens;
}
