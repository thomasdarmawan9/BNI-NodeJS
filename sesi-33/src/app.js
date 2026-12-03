import express from "express";
import swaggerUi from "swagger-ui-express";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { services } from "./services.js";
import { AppError, errorHandler } from "./errors.js";
import { z } from "zod";
import { id } from "./validation.js";
export function createApp(repo, { logger = console } = {}) {
  const app = express(),
    s = services(repo);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.get("/", (req, res) =>
    res.json({
      session: 33,
      mode: repo.kind,
      docs: "/docs",
      health: "/health",
    }),
  );
  app.get("/health", (req, res) => res.json({ status: "ok", mode: repo.kind }));
  const spec = parse(
    readFileSync(new URL("../openapi.yaml", import.meta.url), "utf8"),
  );
  app.get("/openapi.json", (req, res) => res.json(spec));
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(spec));
  const route = (method, path, fn, status = 200) =>
    app[method](path, async (req, res) => {
      const data = await fn(req);
      if (status === 204) return res.status(204).end();
      res.status(status).json(data);
    });
  route("get", "/api/branches", () => s.branches());
  route("get", "/api/customers", (r) => s.customers(r.query));
  route("get", "/api/customers/:id", (r) => s.customer(r.params.id));
  route("post", "/api/customers", (r) => s.createCustomer(r.body), 201);
  route("put", "/api/customers/:id", (r) =>
    s.updateCustomer(r.params.id, r.body),
  );
  route(
    "delete",
    "/api/customers/:id",
    (r) => s.deleteCustomer(r.params.id),
    204,
  );
  route("get", "/api/customers/:id/accounts", (r) =>
    s.customerAccounts(r.params.id),
  );
  route("get", "/api/accounts/:id", (r) => s.account(r.params.id));
  route("get", "/api/accounts/:id/transactions", (r) =>
    s.transactions(r.params.id, r.query),
  );
  route("post", "/api/transfers", (r) => s.transfer(r.body), 201);
  route("get", "/api/reports/branch-balances", () => s.branchBalances());
  route("get", "/api/reports/cashflow", (r) => s.cashflow(r.query));
  route("get", "/api/lab/products", (r) => s.products(r.query));
  route("get", "/api/lab/products/:id", (r) => s.product(r.params.id));
  route("post", "/api/lab/products", (r) => s.createProduct(r.body), 201);
  route(
    "delete",
    "/api/lab/products/:id",
    (r) => s.deleteProduct(r.params.id),
    204,
  );
  if (repo.orders) {
    const query = z
      .object({
        page: z.coerce.number().int().min(1).max(1000000).default(1),
        pageSize: z.coerce.number().int().min(1).max(50).default(10),
        status: z.enum(["NEW", "PAID"]).optional(),
      })
      .strict();
    route("get", "/api/alp/orders", (r) => repo.orders(query.parse(r.query)));
    route("get", "/api/alp/orders/:id", (r) =>
      repo.order(id.parse(r.params.id)),
    );
    route("get", "/api/alp/orders/:id/items", (r) =>
      repo.orderItems(id.parse(r.params.id)),
    );
  }
  app.use((req, res, next) =>
    next(new AppError(404, "NOT_FOUND", "Endpoint tidak ditemukan")),
  );
  app.use(errorHandler(logger));
  return app;
}
