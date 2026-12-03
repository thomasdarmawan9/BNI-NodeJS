import { fixture, cents, money, jakartaTime } from "../fixture.js";
import { AppError, missing } from "../errors.js";
export function memoryRepository() {
  let state = fixture(),
    queue = Promise.resolve();
  const paginate = (rows, p) => ({
    data: structuredClone(
      rows.slice((p.page - 1) * p.pageSize, p.page * p.pageSize),
    ),
    page: p.page,
    pageSize: p.pageSize,
    total: rows.length,
  });
  const find = (rows, id) => {
    const row = rows.find((x) => x.id === id);
    if (!row) throw missing();
    return row;
  };
  const duplicate = (field) =>
    new AppError(409, "DUPLICATE", "Data sudah terdaftar", [
      { field, issue: "unique" },
    ]);
  function checkCustomer(data, except) {
    if (!state.branches.some((b) => b.id === data.branchId))
      throw new AppError(400, "VALIDATION_ERROR", "Cabang tidak ditemukan");
    if (state.customers.some((c) => c.id !== except && c.email === data.email))
      throw duplicate("email");
  }
  return {
    kind: "memory",
    close: async () => {},
    snapshot: () => structuredClone(state),
    branches: async () => structuredClone(state.branches),
    customers: async (p) =>
      paginate(
        state.customers.filter(
          (c) =>
            (!p.q || c.fullName.toLowerCase().includes(p.q.toLowerCase())) &&
            (!p.segment || c.segment === p.segment),
        ),
        p,
      ),
    customer: async (id) => structuredClone(find(state.customers, id)),
    createCustomer: async (data) => {
      checkCustomer(data);
      const id = state.nextCustomer++;
      const row = {
        id,
        cifNo: "CIF-SIM-" + String(id).padStart(4, "0"),
        ...data,
        createdAt: jakartaTime(),
      };
      state.customers.push(row);
      return structuredClone(row);
    },
    updateCustomer: async (id, data) => {
      const c = find(state.customers, id);
      checkCustomer(data, id);
      Object.assign(c, data);
      return structuredClone(c);
    },
    deleteCustomer: async (id) => {
      find(state.customers, id);
      if (state.accounts.some((a) => a.customerId === id))
        throw new AppError(
          409,
          "CUSTOMER_HAS_ACCOUNTS",
          "Nasabah masih memiliki rekening",
        );
      state.customers = state.customers.filter((c) => c.id !== id);
    },
    customerAccounts: async (id) => {
      find(state.customers, id);
      return structuredClone(state.accounts.filter((a) => a.customerId === id));
    },
    account: async (id) => structuredClone(find(state.accounts, id)),
    transactions: async (id, p) => {
      find(state.accounts, id);
      return paginate(
        state.transactions
          .filter(
            (t) =>
              t.accountId === id &&
              (!p.from || t.txnAt.slice(0, 10) >= p.from) &&
              (!p.to || t.txnAt.slice(0, 10) <= p.to) &&
              (!p.category || t.category === p.category),
          )
          .sort((a, b) => a.txnAt.localeCompare(b.txnAt) || a.id - b.id),
        p,
      );
    },
    branchBalances: async () =>
      state.branches.map((b) => ({
        branchId: b.id,
        branchName: b.name,
        balance: money(
          state.accounts
            .filter((a) => a.branchId === b.id)
            .reduce((sum, a) => sum + cents(a.balance), 0n),
        ),
      })),
    cashflow: async (p) => {
      const ts = state.transactions.filter(
        (t) =>
          (!p.from || t.txnAt.slice(0, 10) >= p.from) &&
          (!p.to || t.txnAt.slice(0, 10) <= p.to),
      );
      let incoming = 0n,
        outgoing = 0n;
      for (const t of ts) {
        if (["SETOR", "TRANSFER_MASUK"].includes(t.txnType))
          incoming += cents(t.amount);
        else outgoing += cents(t.amount);
      }
      return { totalIn: money(incoming), totalOut: money(outgoing) };
    },
    async transfer(data, hooks = {}) {
      const previous = queue;
      let release;
      queue = new Promise((r) => {
        release = r;
      });
      await previous;
      const backup = structuredClone(state);
      try {
        const from = find(state.accounts, data.fromAccountId),
          to = find(state.accounts, data.toAccountId);
        for (const a of [from, to])
          if (a.status !== "AKTIF")
            throw new AppError(
              409,
              a.status === "DIBLOKIR" ? "ACCOUNT_BLOCKED" : "ACCOUNT_CLOSED",
              "Rekening tidak aktif",
            );
        const n = cents(data.amount);
        if (cents(from.balance) < n)
          throw new AppError(409, "INSUFFICIENT_BALANCE", "Saldo tidak cukup");
        from.balance = money(cents(from.balance) - n);
        await hooks.afterDebit?.();
        to.balance = money(cents(to.balance) + n);
        const refNo = "REF-SIM-T" + state.nextTransfer++,
          txnAt = jakartaTime();
        for (const [a, type, suffix] of [
          [from, "TRANSFER_KELUAR", "D"],
          [to, "TRANSFER_MASUK", "K"],
        ]) {
          state.transactions.push({
            id: state.transactions.length + 1,
            accountId: a.id,
            txnType: type,
            category: "TRANSFER",
            amount: money(n),
            txnAt,
            description: data.description || "Transfer",
            refNo: refNo + "-" + suffix,
          });
          if (suffix === "D") await hooks.afterFirstMutation?.();
        }
        return { ...data, amount: money(n), refNo, txnAt };
      } catch (error) {
        state = backup;
        throw error;
      } finally {
        release();
      }
    },
    products: async (p) =>
      paginate(
        state.products.filter(
          (r) =>
            !p.q || r.productName.toLowerCase().includes(p.q.toLowerCase()),
        ),
        p,
      ),
    product: async (id) => structuredClone(find(state.products, id)),
    createProduct: async (data) => {
      if (data.sellerId !== 1)
        throw new AppError(400, "VALIDATION_ERROR", "Seller tidak ditemukan");
      if (state.products.some((p) => p.sku === data.sku))
        throw duplicate("sku");
      const p = {
        id: state.nextProduct++,
        ...data,
        price: money(cents(data.price)),
      };
      state.products.push(p);
      return structuredClone(p);
    },
    deleteProduct: async (id) => {
      find(state.products, id);
      state.products = state.products.filter((p) => p.id !== id);
    },
  };
}
