import { Op, QueryTypes } from "sequelize";
import { randomUUID } from "node:crypto";
import * as v from "./validation.js";
import { AppError, missing, invalid } from "./errors.js";
export function service(sequelize, m) {
  const oracle = sequelize.getDialect() === "oracle";
  let queue = Promise.resolve();
  // SQLite demo memakai satu koneksi. Antrean ini bukan pengganti row lock pada Oracle.
  async function managed(task) {
    if (oracle) return sequelize.transaction(task);
    const previous = queue;
    let release;
    queue = new Promise((r) => {
      release = r;
    });
    await previous;
    try {
      return await sequelize.transaction(task);
    } finally {
      release();
    }
  }
  const accountDto = (a) => ({ ...a.toJSON(), balance: v.money(a.balance) });
  const getCustomer = async (id) => {
    const row = await m.Customer.findByPk(v.id(id), {
      include: [
        { model: m.Profile, as: "profile" },
        {
          model: m.Account,
          as: "accounts",
          include: [{ model: m.Transaction, as: "transactions" }],
        },
        {
          model: m.Product,
          as: "products",
          through: { attributes: ["status", "subscribedAt"] },
        },
      ],
      order: [[{ model: m.Account, as: "accounts" }, "id", "ASC"]],
    });
    if (!row) throw missing();
    return row;
  };
  return {
    managed,
    async customers(query) {
      const p = v.page(query),
        where = p.q
          ? {
              [Op.or]: [
                { fullName: { [Op.like]: "%" + p.q + "%" } },
                { email: { [Op.like]: "%" + p.q + "%" } },
              ],
            }
          : {};
      const result = await m.Customer.findAndCountAll({
        where,
        include: [
          {
            model: m.Account,
            as: "accounts",
            attributes: ["id", "accountNo"],
            required: p.hasAccounts,
          },
        ],
        distinct: true,
        limit: p.pageSize,
        offset: (p.page - 1) * p.pageSize,
        order:
          p.sort === "id"
            ? [["id", "ASC"]]
            : [
                ["fullName", "ASC"],
                ["id", "ASC"],
              ],
      });
      return {
        data: result.rows,
        page: p.page,
        pageSize: p.pageSize,
        total: Number(result.count),
      };
    },
    customer: getCustomer,
    createCustomer: (body) => m.Customer.create(v.customerInput(body)),
    async updateCustomer(id, body) {
      const row = await m.Customer.findByPk(v.id(id));
      if (!row) throw missing();
      return row.update(v.customerInput(body));
    },
    async deleteCustomer(id) {
      const count = await m.Customer.destroy({ where: { id: v.id(id) } });
      if (!count) throw missing();
    },
    async accounts() {
      return (
        await m.Account.findAll({
          include: [
            {
              model: m.Customer,
              as: "customer",
              attributes: ["id", "fullName"],
            },
          ],
          order: [["id", "ASC"]],
        })
      ).map(accountDto);
    },
    async transactions(accountId, query = {}) {
      const aid = v.id(accountId);
      if (!(await m.Account.findByPk(aid))) throw missing();
      if (
        Object.keys(query).some(
          (k) => !["from", "to", "page", "pageSize"].includes(k),
        )
      )
        throw invalid();
      const p = v.page({ page: query.page, pageSize: query.pageSize }),
        range = {};
      for (const key of ["from", "to"])
        if (query[key]) {
          const parsed = new Date(query[key] + "T00:00:00Z");
          if (
            typeof query[key] !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(query[key]) ||
            Number.isNaN(parsed.getTime()) ||
            parsed.toISOString().slice(0, 10) !== query[key]
          )
            throw invalid("Tanggal tidak valid");
          const date = new Date(query[key] + "T00:00:00+07:00");
          range[key === "from" ? Op.gte : Op.lt] =
            key === "to" ? new Date(date.getTime() + 86400000) : date;
        }
      if (query.from && query.to && query.from > query.to)
        throw invalid("Rentang terbalik");
      const result = await m.Transaction.findAndCountAll({
        where: {
          accountId: aid,
          ...(Object.getOwnPropertySymbols(range).length
            ? { txnAt: range }
            : {}),
        },
        order: [
          ["txnAt", "ASC"],
          ["id", "ASC"],
        ],
        limit: p.pageSize,
        offset: (p.page - 1) * p.pageSize,
      });
      return {
        data: result.rows.map((t) => ({
          ...t.toJSON(),
          amount: v.money(t.amount),
        })),
        total: Number(result.count),
        page: p.page,
        pageSize: p.pageSize,
      };
    },
    async cursor(query = {}) {
      if (Object.keys(query).some((k) => !["cursor", "pageSize"].includes(k)))
        throw invalid();
      const limit = v.id(query.pageSize ?? 2);
      if (limit > 50) throw invalid();
      const rows = await m.Customer.findAll({
        where: query.cursor ? { id: { [Op.lt]: v.id(query.cursor) } } : {},
        order: [["id", "DESC"]],
        limit: limit + 1,
      });
      const hasMore = rows.length > limit,
        data = rows.slice(0, limit);
      return { data, nextCursor: hasMore ? data.at(-1).id : null };
    },
    async subscribe(customerId, productId, body = {}) {
      if (
        Object.keys(body).some((k) => k !== "status") ||
        (body.status && !["AKTIF", "NONAKTIF"].includes(body.status))
      )
        throw invalid();
      return managed(async (t) => {
        const customer = await m.Customer.findByPk(v.id(customerId), {
          transaction: t,
        });
        const product = await m.Product.findByPk(v.id(productId), {
          transaction: t,
        });
        if (!customer || !product) throw missing();
        await customer.addProduct(product, {
          transaction: t,
          through: { status: body.status || "AKTIF", subscribedAt: new Date() },
        });
        return {
          customerId: customer.id,
          productId: product.id,
          status: body.status || "AKTIF",
        };
      });
    },
    async unsubscribe(customerId, productId) {
      const customer = await m.Customer.findByPk(v.id(customerId));
      if (!customer) throw missing();
      const n = await customer.removeProduct(v.id(productId));
      if (!n) throw missing();
    },
    async products() {
      return m.Product.findAll({ order: [["id", "ASC"]] });
    },
    async report(minimum = "0.00") {
      // Bind, bukan interpolasi nilai. Nama tabel/kolom berasal dari source.
      const min = minimum === "0.00" ? minimum : v.amount(minimum);
      return sequelize.query(
        'SELECT "CUSTOMER_ID" AS "customerId", COUNT(*) AS "accountCount", SUM("BALANCE") AS "balance" FROM "S32_ACCOUNTS" WHERE "BALANCE" >= $minimum GROUP BY "CUSTOMER_ID" ORDER BY "CUSTOMER_ID"',
        { bind: { minimum: Number(min) }, type: QueryTypes.SELECT },
      );
    },
    async nPlusOne() {
      let lazy = 0,
        eager = 0;
      const customers = await m.Customer.findAll({
        order: [["id", "ASC"]],
        logging: () => lazy++,
      });
      for (const c of customers) await c.getAccounts({ logging: () => lazy++ });
      const rows = await m.Customer.findAll({
        include: [{ model: m.Account, as: "accounts" }],
        logging: () => eager++,
      });
      return { customers: rows.length, lazyQueries: lazy, eagerQueries: eager };
    },
    transfer(body, hooks = {}) {
      const data = v.transferInput(body);
      return managed(async (t) => {
        const locked = await m.Account.findAll({
          where: { id: { [Op.in]: [data.fromAccountId, data.toAccountId] } },
          order: [["id", "ASC"]],
          transaction: t,
          ...(oracle ? { lock: t.LOCK.UPDATE } : {}),
        });
        if (locked.length !== 2) throw missing();
        for (const a of locked)
          if (a.status !== "AKTIF")
            throw new AppError(
              409,
              a.status === "DIBLOKIR" ? "ACCOUNT_BLOCKED" : "ACCOUNT_CLOSED",
              "Rekening tidak aktif",
            );
        // Nilai literal hanya berasal dari formatter angka tervalidasi, tidak menerima SQL dari klien.
        const [changed] = await m.Account.update(
          { balance: sequelize.literal('"BALANCE" - ' + data.amount) },
          {
            where: {
              id: data.fromAccountId,
              balance: { [Op.gte]: Number(data.amount) },
            },
            transaction: t,
          },
        );
        if (!changed)
          throw new AppError(409, "INSUFFICIENT_BALANCE", "Saldo tidak cukup");
        await hooks.afterDebit?.();
        await m.Account.update(
          { balance: sequelize.literal('"BALANCE" + ' + data.amount) },
          { where: { id: data.toAccountId }, transaction: t },
        );
        const refNo = "ORM-" + randomUUID(),
          txnAt = new Date();
        await m.Transaction.create(
          {
            accountId: data.fromAccountId,
            amount: Number(data.amount),
            txnType: "TRANSFER_KELUAR",
            refNo: refNo + "-D",
            txnAt,
          },
          { transaction: t },
        );
        await hooks.afterFirstMutation?.();
        await m.Transaction.create(
          {
            accountId: data.toAccountId,
            amount: Number(data.amount),
            txnType: "TRANSFER_MASUK",
            refNo: refNo + "-K",
            txnAt,
          },
          { transaction: t },
        );
        return { ...data, refNo, txnAt };
      });
    },
    async unmanagedRollback() {
      const t = await sequelize.transaction();
      try {
        await m.Note.create(
          { text: "Tidak boleh tersimpan" },
          { transaction: t },
        );
        throw new Error("Simulasi gagal unmanaged");
      } catch (e) {
        await t.rollback();
        if (e.message !== "Simulasi gagal unmanaged") throw e;
        return { rolledBack: true };
      }
    },
  };
}
