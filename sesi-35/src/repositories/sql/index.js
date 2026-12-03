import driver from "oracledb";
import { randomUUID } from "node:crypto";
import { AppError, missing } from "../../errors.js";
import { cents, money, jakartaTime } from "../../fixture.js";
// Seluruh SQL runtime berada di repository ini. Semua nilai dari klien dibind.
const numeric = new Set([
  "id",
  "customerId",
  "accountId",
  "branchId",
  "sellerId",
  "stock",
  "total",
  "page",
  "pageSize",
]);
const map = (r) =>
  Object.fromEntries(
    Object.entries(r).map(([k, v]) => [
      k,
      numeric.has(k) && v !== null ? Number(v) : v,
    ]),
  );
const customerCols =
  'customer_id "id", cif_no "cifNo", full_name "fullName", email "email", phone "phone", segment "segment", branch_id "branchId", ' +
  "TO_CHAR(created_at AT TIME ZONE '+07:00', 'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM') \"createdAt\"";
const amountSql = (bind) =>
  "TO_NUMBER(:" +
  bind +
  ", '9999999999990D00', 'NLS_NUMERIC_CHARACTERS=''.,''')";
const decimal = (col) =>
  "TO_CHAR(" + col + ", 'FM9999999999990D00', 'NLS_NUMERIC_CHARACTERS=''.,''')";
const accountCols =
  'account_id "id", customer_id "customerId", account_no "accountNo", branch_id "branchId", status "status", ' +
  decimal("balance") +
  ' "balance"';
const stamp =
  "TO_CHAR(txn_at AT TIME ZONE '+07:00', 'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM')";
const timeBind = (b) =>
  "TO_TIMESTAMP_TZ(:" +
  b +
  " || ' 00:00:00 +07:00','YYYY-MM-DD HH24:MI:SS TZH:TZM')";
const escapeLike = (v) =>
  "%" + v.toLowerCase().replace(/[\\%_]/g, "\\$&") + "%";
export function oracleRepository(db) {
  const query = async (sql, binds = {}, options = {}) =>
    (await db.query(sql, binds, options)).rows?.map(map) || [];
  const one = async (sql, binds) => {
    const [r] = await query(sql, binds);
    if (!r) throw missing();
    return r;
  };
  const account = (id) =>
    one("SELECT " + accountCols + " FROM accounts WHERE account_id=:id", {
      id,
    });
  const customer = (id) =>
    one("SELECT " + customerCols + " FROM customers WHERE customer_id=:id", {
      id,
    });
  const mutate = (sql, binds) => db.query(sql, binds, { autoCommit: true });
  async function page(table, cols, where, binds, order, p) {
    const [{ total }] = await query(
      'SELECT COUNT(*) "total" FROM ' + table + where,
      binds,
    );
    const rows = await query(
      "SELECT " +
        cols +
        " FROM " +
        table +
        where +
        " ORDER BY " +
        order +
        " OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY",
      { ...binds, offset: (p.page - 1) * p.pageSize, limit: p.pageSize },
    );
    return { data: rows, page: p.page, pageSize: p.pageSize, total };
  }
  function filters(p, base = " WHERE 1=1", binds = {}) {
    let where = base;
    if (p.from) {
      where += " AND txn_at >= " + timeBind("dateFrom");
      binds.dateFrom = p.from;
    }
    if (p.to) {
      where += " AND txn_at < " + timeBind("dateTo") + " + INTERVAL '1' DAY";
      binds.dateTo = p.to;
    }
    if (p.category) {
      where += " AND category=:category";
      binds.category = p.category;
    }
    return { where, binds };
  }
  return {
    kind: "oracle",
    close: () => db.closePool(),
    db,
    branches: () =>
      query(
        'SELECT branch_id "id", branch_code "code", branch_name "name" FROM branches ORDER BY branch_id',
      ),
    customers: (p) => {
      let where = " WHERE 1=1";
      const binds = {};
      if (p.q) {
        where += " AND LOWER(full_name) LIKE :q ESCAPE '\\'";
        binds.q = escapeLike(p.q);
      }
      if (p.segment) {
        where += " AND segment=:segment";
        binds.segment = p.segment;
      }
      return page("customers", customerCols, where, binds, "customer_id", p);
    },
    customer,
    async createCustomer(data) {
      const binds = {
        ...data,
        temp: "TMP-" + randomUUID(),
        outId: { dir: driver.BIND_OUT, type: driver.NUMBER },
      };
      // Satu statement PL/SQL + autoCommit: insert dan CIF final harus berhasil bersama.
      const r = await db.query(
        "BEGIN INSERT INTO customers(cif_no,full_name,email,phone,segment,branch_id) VALUES(:temp,:fullName,:email,:phone,:segment,:branchId) RETURNING customer_id INTO :outId; UPDATE customers SET cif_no='CIF-SIM-' || LPAD(TO_CHAR(:outId),4,'0') WHERE customer_id=:outId; END;",
        binds,
        { autoCommit: true },
      );
      return customer(
        Number(
          Array.isArray(r.outBinds.outId)
            ? r.outBinds.outId[0]
            : r.outBinds.outId,
        ),
      );
    },
    async updateCustomer(id, data) {
      const r = await mutate(
        "UPDATE customers SET full_name=:fullName,email=:email,phone=:phone,segment=:segment,branch_id=:branchId WHERE customer_id=:id",
        { ...data, id },
      );
      if (!r.rowsAffected) throw missing();
      return customer(id);
    },
    async deleteCustomer(id) {
      const r = await mutate("DELETE FROM customers WHERE customer_id=:id", {
        id,
      });
      if (!r.rowsAffected) throw missing();
    },
    async customerAccounts(id) {
      await customer(id);
      return query(
        "SELECT " +
          accountCols +
          " FROM accounts WHERE customer_id=:id ORDER BY account_id",
        { id },
      );
    },
    account,
    async transactions(id, p) {
      await account(id);
      const { where, binds } = filters(p, " WHERE account_id=:id", { id });
      return page(
        "transactions",
        'txn_id "id",account_id "accountId",txn_type "txnType",category "category",' +
          decimal("amount") +
          ' "amount",' +
          stamp +
          ' "txnAt",description "description",ref_no "refNo"',
        where,
        binds,
        "txn_at,txn_id",
        p,
      );
    },
    branchBalances: () =>
      query(
        'SELECT b.branch_id "branchId",b.branch_name "branchName",' +
          decimal("NVL(SUM(a.balance),0)") +
          ' "balance" FROM branches b LEFT JOIN accounts a ON a.branch_id=b.branch_id GROUP BY b.branch_id,b.branch_name ORDER BY b.branch_id',
      ),
    async cashflow(p) {
      const { where, binds } = filters(p);
      return (
        await query(
          "SELECT " +
            decimal(
              "NVL(SUM(CASE WHEN txn_type IN ('SETOR','TRANSFER_MASUK') THEN amount ELSE 0 END),0)",
            ) +
            ' "totalIn",' +
            decimal(
              "NVL(SUM(CASE WHEN txn_type IN ('TARIK','TRANSFER_KELUAR') THEN amount ELSE 0 END),0)",
            ) +
            ' "totalOut" FROM transactions' +
            where,
          binds,
        )
      )[0];
    },
    transfer: (data, hooks = {}) =>
      db.transaction(async (c) => {
        const locked = (
          await c.execute(
            "SELECT " +
              accountCols +
              " FROM accounts WHERE account_id IN (:fromId,:toId) ORDER BY account_id FOR UPDATE",
            { fromId: data.fromAccountId, toId: data.toAccountId },
            { outFormat: driver.OUT_FORMAT_OBJECT },
          )
        ).rows.map(map);
        if (locked.length !== 2) throw missing();
        for (const a of locked)
          if (a.status !== "AKTIF")
            throw new AppError(
              409,
              a.status === "DIBLOKIR" ? "ACCOUNT_BLOCKED" : "ACCOUNT_CLOSED",
              "Rekening tidak aktif",
            );
        const amount = money(cents(data.amount));
        const debit = await c.execute(
          "UPDATE accounts SET balance=balance-" +
            amountSql("amount") +
            " WHERE account_id=:id AND balance>=" +
            amountSql("amount"),
          { id: data.fromAccountId, amount },
          { autoCommit: false },
        );
        if (!debit.rowsAffected)
          throw new AppError(409, "INSUFFICIENT_BALANCE", "Saldo tidak cukup");
        await hooks.afterDebit?.();
        await c.execute(
          "UPDATE accounts SET balance=balance+" +
            amountSql("amount") +
            " WHERE account_id=:id",
          { id: data.toAccountId, amount },
          { autoCommit: false },
        );
        const seq = await c.execute(
          "SELECT transfer_ref_seq.NEXTVAL AS n FROM dual",
          {},
          { outFormat: driver.OUT_FORMAT_OBJECT },
        );
        const refNo = "REF-SIM-T" + seq.rows[0].N,
          txnAt = jakartaTime();
        for (const [id, type, suffix] of [
          [data.fromAccountId, "TRANSFER_KELUAR", "D"],
          [data.toAccountId, "TRANSFER_MASUK", "K"],
        ]) {
          await c.execute(
            "INSERT INTO transactions(account_id,txn_type,category,amount,txn_at,description,ref_no) VALUES(:id,:type,'TRANSFER'," +
              amountSql("amount") +
              ",:at,:description,:ref)",
            {
              id,
              type,
              amount,
              at: new Date(txnAt),
              description: data.description || "Transfer",
              ref: refNo + "-" + suffix,
            },
            { autoCommit: false },
          );
          if (suffix === "D") await hooks.afterFirstMutation?.();
        }
        return { ...data, amount, refNo, txnAt };
      }),
    products: (p) => {
      const where = p.q ? " WHERE LOWER(product_name) LIKE :q ESCAPE '\\'" : "";
      return page(
        "mkt_products",
        'product_id "id",seller_id "sellerId",sku "sku",product_name "productName",' +
          decimal("price") +
          ' "price",stock "stock"',
        where,
        p.q ? { q: escapeLike(p.q) } : {},
        "product_id",
        p,
      );
    },
    product: (id) =>
      one(
        'SELECT product_id "id",seller_id "sellerId",sku "sku",product_name "productName",' +
          decimal("price") +
          ' "price",stock "stock" FROM mkt_products WHERE product_id=:id',
        { id },
      ),
    async createProduct(data) {
      const r = await mutate(
        "INSERT INTO mkt_products(seller_id,sku,product_name,price,stock) VALUES(:sellerId,:sku,:productName," +
          amountSql("price") +
          ",:stock) RETURNING product_id INTO :outId",
        {
          ...data,
          price: money(cents(data.price)),
          outId: { dir: driver.BIND_OUT, type: driver.NUMBER },
        },
      );
      return this.product(Number(r.outBinds.outId[0]));
    },
    async deleteProduct(id) {
      const r = await mutate("DELETE FROM mkt_products WHERE product_id=:id", {
        id,
      });
      if (!r.rowsAffected) throw missing();
    },
  };
}
