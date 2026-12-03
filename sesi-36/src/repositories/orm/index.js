import { Op, QueryTypes, ForeignKeyConstraintError } from "sequelize";
import { randomUUID } from "node:crypto";
import { AppError, missing } from "../../errors.js";
import { cents, money, jakartaTime } from "../../fixture.js";
import {
  customerDto,
  accountDto,
  transactionDto,
  productDto,
  toMoney,
} from "../../format.js";
export function ormRepository(s, m) {
  const oracle = s.getDialect() === "oracle";
  let sequence = 100001,
    queue = Promise.resolve();
  const one = async (model, id, options = {}) => {
    const row = await model.findByPk(id, options);
    if (!row) throw missing();
    return row;
  };
  async function managed(task) {
    if (oracle) return s.transaction(task);
    const prior = queue;
    let release;
    queue = new Promise((r) => {
      release = r;
    });
    await prior;
    try {
      return await s.transaction(task);
    } finally {
      release();
    }
  }
  const page = async (model, p, where, mapper, order, include) => {
    const r = await model.findAndCountAll({
      where,
      include,
      distinct: !!include,
      order,
      offset: (p.page - 1) * p.pageSize,
      limit: p.pageSize,
    });
    return {
      data: r.rows.map(mapper),
      page: p.page,
      pageSize: p.pageSize,
      total: Number(r.count),
    };
  };
  // INSTR/LOWER memakai nilai yang di-escape Sequelize, tanpa wildcard dari input.
  const contains = (column, q) =>
    q
      ? s.where(s.fn("INSTR", s.fn("LOWER", s.col(column)), q.toLowerCase()), {
          [Op.gt]: 0,
        })
      : undefined;
  function txnWhere(id, p) {
    const where = id ? { accountId: id } : {};
    if (p.from || p.to) {
      where.txnAt = {};
      if (p.from) where.txnAt[Op.gte] = new Date(p.from + "T00:00:00+07:00");
      if (p.to)
        where.txnAt[Op.lt] = new Date(
          new Date(p.to + "T00:00:00+07:00").getTime() + 86400000,
        );
    }
    if (p.category) where.category = p.category;
    return where;
  }
  const repo = {
    kind: "orm-" + s.getDialect(),
    sequelize: s,
    models: m,
    close: () => s.close(),
    managed,
    branches: async () =>
      (await m.Branch.findAll({ order: [["id", "ASC"]] })).map((x) =>
        x.toJSON(),
      ),
    customers: (p) => {
      const where = {};
      if (p.q) where[Op.or] = [contains("Customer.FULL_NAME", p.q)];
      if (p.segment) where.segment = p.segment;
      return page(
        m.Customer,
        p,
        where,
        customerDto,
        [["id", "ASC"]],
        [{ model: m.Branch, as: "branch", attributes: ["id"] }],
      );
    },
    customer: async (id) => customerDto(await one(m.Customer, id)),
    createCustomer: (data) =>
      managed(async (transaction) => {
        const row = await m.Customer.create(
          { ...data, cifNo: "TMP-" + randomUUID() },
          { transaction },
        );
        await row.update(
          { cifNo: "CIF-SIM-" + String(row.id).padStart(4, "0") },
          { transaction },
        );
        return customerDto(row);
      }),
    async updateCustomer(id, data) {
      const row = await one(m.Customer, id);
      await row.update(data);
      return customerDto(row);
    },
    async deleteCustomer(id) {
      try {
        if (!(await m.Customer.destroy({ where: { id } }))) throw missing();
      } catch (e) {
        if (
          e instanceof ForeignKeyConstraintError &&
          (await m.Account.count({ where: { customerId: id } }))
        )
          throw new AppError(
            409,
            "CUSTOMER_HAS_ACCOUNTS",
            "Data masih mempunyai relasi",
          );
        throw e;
      }
    },
    async customerAccounts(id) {
      await one(m.Customer, id);
      return (
        await m.Account.findAll({
          where: { customerId: id },
          order: [["id", "ASC"]],
        })
      ).map(accountDto);
    },
    account: async (id) => accountDto(await one(m.Account, id)),
    async transactions(id, p) {
      await one(m.Account, id);
      return page(m.Transaction, p, txnWhere(id, p), transactionDto, [
        ["txnAt", "ASC"],
        ["id", "ASC"],
      ]);
    },
    branchBalances: async () => {
      const amount = oracle
        ? "CAST(NVL(SUM(a.balance),0) AS NUMBER(17,2))"
        : "COALESCE(SUM(a.balance),0)";
      const rows = await s.query(
        'SELECT b.branch_id AS "branchId",b.branch_name AS "branchName",' +
          amount +
          ' AS "balance" FROM branches b LEFT JOIN accounts a ON a.branch_id=b.branch_id GROUP BY b.branch_id,b.branch_name ORDER BY b.branch_id',
        { type: QueryTypes.SELECT },
      );
      return rows.map((r) => ({
        ...r,
        branchId: Number(r.branchId),
        balance: toMoney(r.balance),
      }));
    },
    async cashflow(p) {
      // Agregasi sengaja raw, nilainya tetap bind. CAST menjaga scale hasil Oracle.
      let where = " WHERE 1=1";
      const bind = {};
      if (p.from) {
        where += oracle
          ? " AND txn_at >= TO_TIMESTAMP_TZ($dateFrom || ' 00:00:00 +07:00','YYYY-MM-DD HH24:MI:SS TZH:TZM')"
          : " AND txn_at >= $dateFrom";
        bind.dateFrom = oracle
          ? p.from
          : new Date(p.from + "T00:00:00+07:00")
              .toISOString()
              .replace("T", " ")
              .replace("Z", " +00:00");
      }
      if (p.to) {
        where += oracle
          ? " AND txn_at < TO_TIMESTAMP_TZ($dateTo || ' 00:00:00 +07:00','YYYY-MM-DD HH24:MI:SS TZH:TZM') + INTERVAL '1' DAY"
          : " AND txn_at < $dateTo";
        bind.dateTo = oracle
          ? p.to
          : new Date(new Date(p.to + "T00:00:00+07:00").getTime() + 86400000)
              .toISOString()
              .replace("T", " ")
              .replace("Z", " +00:00");
      }
      if (p.category) {
        where += " AND category=$category";
        bind.category = p.category;
      }
      const aggregate = (types) =>
        "COALESCE(SUM(CASE WHEN txn_type IN (" +
        types +
        ") THEN amount ELSE 0 END),0)";
      const cast = (x) => (oracle ? "CAST(" + x + " AS NUMBER(17,2))" : x);
      const [r] = await s.query(
        "SELECT " +
          cast(aggregate("'SETOR','TRANSFER_MASUK'")) +
          ' AS "totalIn",' +
          cast(aggregate("'TARIK','TRANSFER_KELUAR'")) +
          ' AS "totalOut" FROM transactions' +
          where,
        { bind, type: QueryTypes.SELECT },
      );
      return { totalIn: toMoney(r.totalIn), totalOut: toMoney(r.totalOut) };
    },
    transfer: (data, hooks = {}) =>
      (hooks.transaction ? (work) => work(hooks.transaction) : managed)(
        async (transaction) => {
          const rows = await m.Account.findAll({
            where: { id: { [Op.in]: [data.fromAccountId, data.toAccountId] } },
            order: [["id", "ASC"]],
            transaction,
            ...(oracle ? { lock: transaction.LOCK.UPDATE } : {}),
          });
          if (rows.length !== 2) throw missing();
          await hooks.authorize?.(
            rows.find((a) => a.id === data.fromAccountId),
          );
          for (const a of rows)
            if (a.status !== "AKTIF")
              throw new AppError(
                409,
                a.status === "DIBLOKIR" ? "ACCOUNT_BLOCKED" : "ACCOUNT_CLOSED",
                "Rekening tidak aktif",
              );
          const amount = money(cents(data.amount)),
            from = rows.find((a) => a.id === data.fromAccountId);
          if (cents(toMoney(from.balance)) < cents(amount))
            throw new AppError(
              409,
              "INSUFFICIENT_BALANCE",
              "Saldo tidak cukup",
            );
          await m.Account.decrement("balance", {
            by: amount,
            where: { id: data.fromAccountId },
            transaction,
          });
          await hooks.afterDebit?.();
          await m.Account.increment("balance", {
            by: amount,
            where: { id: data.toAccountId },
            transaction,
          });
          let n = sequence++;
          if (oracle) {
            const [r] = await s.query(
              'SELECT transfer_ref_seq.NEXTVAL AS "n" FROM dual',
              { type: QueryTypes.SELECT, transaction },
            );
            n = r.n;
          }
          const refNo = "REF-SIM-T" + n,
            txnAt = jakartaTime();
          for (const [accountId, txnType, suffix] of [
            [data.fromAccountId, "TRANSFER_KELUAR", "D"],
            [data.toAccountId, "TRANSFER_MASUK", "K"],
          ]) {
            // Literal hanya berupa angka hasil formatter BigInt, bukan teks bebas dari request.
            await m.Transaction.create(
              {
                accountId,
                txnType,
                category: "TRANSFER",
                amount: s.literal(amount),
                txnAt: new Date(txnAt),
                description: data.description || "Transfer",
                refNo: refNo + "-" + suffix,
              },
              { transaction },
            );
            if (suffix === "D") await hooks.afterFirstMutation?.();
          }
          return { ...data, amount, refNo, txnAt };
        },
      ),
    products: (p) =>
      page(
        m.Product,
        p,
        p.q ? { [Op.and]: [contains("PRODUCT_NAME", p.q)] } : {},
        productDto,
        [["id", "ASC"]],
      ),
    product: async (id) => productDto(await one(m.Product, id)),
    createProduct: async (data) => {
      const row = await m.Product.create({
        ...data,
        price: s.literal(money(cents(data.price))),
      });
      return productDto(await row.reload());
    },
    async deleteProduct(id) {
      if (!(await m.Product.destroy({ where: { id } }))) throw missing();
    },
    orders: (p) =>
      page(
        m.Order,
        p,
        p.status ? { status: p.status } : {},
        (r) => ({ ...r.toJSON(), totalAmount: toMoney(r.totalAmount) }),
        [["id", "ASC"]],
      ),
    order: async (id) => {
      const r = await one(m.Order, id);
      return { ...r.toJSON(), totalAmount: toMoney(r.totalAmount) };
    },
    async orderItems(id) {
      const parent = await one(m.Order, id);
      return {
        data: (await parent.getItems({ order: [["id", "ASC"]] })).map((r) => ({
          ...r.toJSON(),
          unitPrice: toMoney(r.unitPrice),
        })),
      };
    },
  };
  return repo;
}
