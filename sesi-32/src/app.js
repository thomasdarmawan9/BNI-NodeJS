import express from "express";
import { AppError, normalize, invalid } from "./errors.js";
import { id, money } from "./validation.js";
export function createApp(s, mode, { logger = console } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.set("json replacer", (key, value) =>
    ["amount", "balance"].includes(key) && value !== null
      ? money(value)
      : value,
  );
  app.get("/", (req, res) =>
    res.type("html").send(
      '<!doctype html><html lang="id"><meta charset="utf-8"><title>BNI Sesi 32</title><h1>Sesi 32: Sequelize &amp; Relasi</h1><p>Mode: ' +
        mode +
        "</p><ul>" +
        [
          ["/health", "Status"],
          ["/api/customers", "Nasabah + relasi rekening"],
          ["/api/customers/1", "Relasi 1:1, 1:N, N:M"],
          ["/api/accounts", "Rekening"],
          ["/api/customers-cursor", "Pagination cursor"],
          ["/api/reports/balances", "Laporan bind"],
          ["/api/examples/n-plus-one", "Jumlah query lazy/eager"],
        ]
          .map(
            ([url, label]) =>
              '<li><a href="' + url + '">' + label + "</a></li>",
          )
          .join("") +
        "</ul><p>Contoh permintaan ada di requests.http dan README.</p></html>",
    ),
  );
  app.get("/health", (req, res) => res.json({ status: "ok", mode }));
  const route = (method, path, fn, status = 200) =>
    app[method](path, async (req, res) => {
      const result = await fn(req);
      if (status === 204) return res.status(status).end();
      res.status(status).json(result);
    });
  route("get", "/api/customers", (r) => s.customers(r.query));
  route("get", "/api/customers-cursor", (r) => s.cursor(r.query));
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
  route("get", "/api/accounts", () => s.accounts());
  route("get", "/api/accounts/:id/transactions", (r) =>
    s.transactions(r.params.id, r.query),
  );
  route("get", "/api/products", () => s.products());
  route(
    "post",
    "/api/customers/:id/products/:productId",
    (r) => s.subscribe(r.params.id, r.params.productId, r.body),
    201,
  );
  route(
    "delete",
    "/api/customers/:id/products/:productId",
    (r) => s.unsubscribe(r.params.id, r.params.productId),
    204,
  );
  route("post", "/api/transfers", (r) => s.transfer(r.body), 201);
  route("get", "/api/reports/balances", (r) => s.report(r.query.minimum));
  route("get", "/api/examples/n-plus-one", () => s.nPlusOne());
  // Optimistic locking: versi wajib dikirim agar konflik perubahan terlihat.
  route("put", "/api/notes/:id", async (r) => {
    if (
      !r.body ||
      typeof r.body.text !== "string" ||
      r.body.text.length > 100 ||
      !Number.isInteger(r.body.version) ||
      r.body.version < 0
    )
      throw invalid();
    const note = await s.models.Note.findByPk(id(r.params.id));
    if (!note) throw new AppError(404, "NOT_FOUND", "Catatan tidak ditemukan");
    if (note.version !== r.body.version)
      throw new AppError(
        409,
        "VERSION_CONFLICT",
        "Data telah diubah oleh proses lain",
      );
    note.text = r.body.text;
    return note.save();
  });
  app.use((req, res, next) =>
    next(new AppError(404, "NOT_FOUND", "Endpoint tidak ditemukan")),
  );
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const e = normalize(error);
    if (e.status === 500) logger.error(error);
    res.status(e.status).json({ error: { code: e.code, message: e.message } });
  });
  return app;
}
