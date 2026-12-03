import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import swaggerUi from "swagger-ui-express";
import { AppError, normalize, missing } from "./errors.js";
import { services } from "./services.js";
import * as v from "./validation.js";
import {
  verifyToken,
  requireRole,
  assertOwner,
  forbidden,
} from "./auth/middleware.js";
export function createApp(
  repo,
  auth,
  config,
  { logger = console, audit = () => {}, transfers, readiness } = {},
) {
  const app = express(),
    s = services(repo);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({ origin: config.origins, methods: ["GET", "POST", "PUT", "DELETE"] }),
  );
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.set("X-Request-Id", req.requestId);
    res.on("finish", () =>
      audit({
        event: "http",
        requestId: req.requestId,
        method: req.method,
        path: req.path,
        ip: req.ip,
        status: res.statusCode,
        userId: req.user?.id,
        role: req.user?.role,
      }),
    );
    next();
  });
  app.use(express.json({ limit: "32kb" }));
  app.get("/", (req, res) =>
    res
      .type("html")
      .send(
        '<!doctype html><html lang="id"><meta charset="utf-8"><title>BNI Sesi 36</title><h1>JWT Authentication &amp; Secure API</h1><p>Mode ' +
          repo.kind +
          '</p><p><a href="/docs/">Swagger: register, login, lalu Authorize dengan access token</a></p><p>Contoh akun demo dan request tersedia di README serta requests.http.</p></html>',
      ),
  );
  app.get("/live", (req, res) => res.json({ status: "ok" }));
  app.get("/health", async (req, res) => {
    const result = await readiness();
    res.status(result.status).json(result.body);
  });
  const spec = parse(
    readFileSync(new URL("../openapi.yaml", import.meta.url), "utf8"),
  );
  app.get("/openapi.json", (req, res) => res.json(spec));
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(spec));
  const limitOptions = {
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(
        new AppError(
          429,
          "RATE_LIMITED",
          "Terlalu banyak percobaan; coba lagi nanti",
        ),
      ),
  };
  const ipLimiter = rateLimit(limitOptions);
  const accountLimiter = rateLimit({
    ...limitOptions,
    keyGenerator: (req) =>
      "account:" +
      String(req.body?.username || "")
        .toLowerCase()
        .slice(0, 60),
  });
  const registerLimiter = rateLimit({
    ...limitOptions,
    limit: 10,
    skipSuccessfulRequests: false,
  });
  app.post("/auth/register", registerLimiter, async (req, res) =>
    res.status(201).json(await auth.register(req.body)),
  );
  app.post("/auth/login", ipLimiter, accountLimiter, async (req, res) =>
    res.json(
      await auth.login(req.body, { ip: req.ip, requestId: req.requestId }),
    ),
  );
  const api = express.Router();
  api.use(verifyToken(auth, audit));
  const route = (method, path, roles, fn, status = 200) =>
    api[method](path, requireRole(...roles), async (req, res) => {
      const result = await fn(req);
      if (status === 204) return res.status(status).end();
      res.status(status).json(result);
    });
  const STAFF = ["ADMIN", "TELLER"],
    ALL = [...STAFF, "CUSTOMER"];
  route("get", "/me", ALL, (r) => ({
    id: r.user.id,
    username: r.user.username,
    role: r.user.role,
    customerId: r.user.customerId,
  }));
  route("get", "/branches", STAFF, () => s.branches());
  route("get", "/customers", STAFF, (r) => s.customers(r.query));
  route("get", "/customers/:id", STAFF, (r) => s.customer(r.params.id));
  route("post", "/customers", STAFF, (r) => s.createCustomer(r.body), 201);
  route("put", "/customers/:id", STAFF, (r) =>
    s.updateCustomer(r.params.id, r.body),
  );
  route(
    "delete",
    "/customers/:id",
    ["ADMIN"],
    (r) => s.deleteCustomer(r.params.id),
    204,
  );
  route("get", "/customers/:id/accounts", ALL, (r) => {
    const id = v.id.parse(r.params.id);
    if (r.user.role === "CUSTOMER" && String(r.user.customerId) !== String(id))
      throw forbidden();
    return s.customerAccounts(id);
  });
  route("get", "/accounts/:id", ALL, async (r) => {
    const a = await s.account(r.params.id);
    assertOwner(r.user, a);
    return a;
  });
  route("get", "/accounts/:id/transactions", ALL, async (r) => {
    const a = await s.account(r.params.id);
    assertOwner(r.user, a);
    return s.transactions(r.params.id, r.query);
  });
  route(
    "post",
    "/transfers",
    ["TELLER", "CUSTOMER"],
    (r) => {
      const body = v.transfer.parse(r.body);
      return transfers.execute(r.user, body, r.get("Idempotency-Key"));
    },
    201,
  );
  route("get", "/reports/branch-balances", ["ADMIN"], () => s.branchBalances());
  route("get", "/reports/cashflow", ["ADMIN"], (r) => s.cashflow(r.query));
  route("get", "/users", ["ADMIN"], () => auth.list());
  route("put", "/users/:id", ["ADMIN"], (r) =>
    auth.update(r.params.id, r.body),
  );
  app.use("/api", api);
  app.use((req, res, next) => next(missing()));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const e = normalize(error);
    if (e.status === 500)
      logger.error?.({
        requestId: req.requestId,
        kind: error.name,
        stack: error.stack,
      });
    if (e.status === 403 || e.status === 429)
      audit({
        event: e.status === 403 ? "access_denied" : "rate_limited",
        requestId: req.requestId,
        userId: req.user?.id,
        role: req.user?.role,
        path: req.path,
      });
    res.status(e.status).json({
      error: {
        code: e.code,
        message: e.message,
        ...(e.details ? { details: e.details } : {}),
      },
      requestId: req.requestId,
    });
  });
  return app;
}
