import { fail } from '../errors.js';
import { cents, decimal } from '../lib/money.js';

export function createBankService(repo) {
  const requireStaff = (actor) => { if (actor.role !== 'STAFF') fail('FORBIDDEN', 'Khusus petugas demo'); };
  const owner = (actor, customerId) => {
    if (actor.role !== 'STAFF' && actor.customerId !== customerId) fail('FORBIDDEN', 'Resource bukan milik identitas demo ini');
  };
  const find = (rows, key, what) => {
    const row = rows.find((item) => item.id === key);
    if (!row) fail('NOT_FOUND', `${what} tidak ditemukan`);
    return row;
  };
  const match = (customer, expected) => {
    if (!expected) fail('PRECONDITION_REQUIRED', 'If-Match wajib diisi dari ETag terakhir');
    if (expected !== `"customer-${customer.id}-v${customer.version}"`) fail('PRECONDITION_FAILED', 'ETag sudah berubah');
  };
  const unique = (state, email, excluding) => {
    if (state.customers.some((row) => row.email === email && row.id !== excluding)) fail('CONFLICT', 'Email sudah terpakai');
  };
  return {
    async customers(actor, { page, pageSize }) {
      requireStaff(actor);
      const rows = repo.read().customers.sort((a, b) => a.id - b.id);
      return { data: rows.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: rows.length };
    },
    async customer(actor, id) { owner(actor, id); return find(repo.read().customers, id, 'Nasabah'); },
    async createCustomer(actor, data) {
      requireStaff(actor);
      return repo.transaction((state) => {
        unique(state, data.email);
        const row = { id: state.nextCustomer++, ...data, status: 'ACTIVE', version: 1 };
        state.customers.push(row);
        return row;
      });
    },
    async updateCustomer(actor, id, data, expected, patch) {
      requireStaff(actor);
      return repo.transaction((state) => {
        const row = find(state.customers, id, 'Nasabah');
        match(row, expected);
        unique(state, data.email ?? row.email, id);
        const fields = patch ? { name: row.name, email: row.email, ...(row.phone ? { phone: row.phone } : {}), segment: row.segment, ...data } : { ...data };
        if (fields.phone === null) delete fields.phone; // merge-patch: null menghapus field opsional.
        const changed = ['name', 'email', 'phone', 'segment'].some((key) => row[key] !== fields[key]);
        const replacement = { id, ...fields, status: row.status, version: row.version + Number(changed) };
        state.customers[state.customers.indexOf(row)] = replacement;
        return replacement;
      });
    },
    async deleteCustomer(actor, id) {
      requireStaff(actor);
      return repo.transaction((state) => {
        find(state.customers, id, 'Nasabah');
        if (state.accounts.some((row) => row.customerId === id)) fail('CUSTOMER_HAS_ACCOUNTS', 'Nasabah masih punya rekening');
        state.customers = state.customers.filter((row) => row.id !== id);
      });
    },
    async accounts(actor, customerId) {
      owner(actor, customerId);
      const state = repo.read();
      find(state.customers, customerId, 'Nasabah');
      return state.accounts.filter((row) => row.customerId === customerId).sort((a, b) => a.id - b.id);
    },
    async account(actor, id) {
      const row = find(repo.read().accounts, id, 'Rekening');
      owner(actor, row.customerId);
      return row;
    },
    async createAccount(actor, customerId, type) {
      requireStaff(actor);
      return repo.transaction((state) => {
        if (find(state.customers, customerId, 'Nasabah').status !== 'ACTIVE') fail('CUSTOMER_INACTIVE', 'Nasabah tidak aktif');
        const id = state.nextAccount++;
        const row = { id, customerId, accountNo: String(7000000000 + id), type, balance: '0.00', currency: 'IDR', status: 'ACTIVE', openedAt: new Date().toISOString() };
        state.accounts.push(row);
        return row;
      });
    },
    async setAccountStatus(actor, id, status) {
      requireStaff(actor);
      return repo.transaction((state) => { const row = find(state.accounts, id, 'Rekening'); row.status = status; return row; });
    },
    async transactions(actor, accountId, { page, pageSize, from, to }) {
      const state = repo.read();
      owner(actor, find(state.accounts, accountId, 'Rekening').customerId);
      const filtered = state.transactions.filter((row) => row.accountId === accountId &&
        (!from || row.createdAt.slice(0, 10) >= from) && (!to || row.createdAt.slice(0, 10) <= to))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id);
      return { data: filtered.slice((page - 1) * pageSize, page * pageSize), total: filtered.length, page, pageSize };
    },
    async transfer(actor, data, key) {
      if (typeof key !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(key)) fail('VALIDATION_ERROR', 'Idempotency-Key wajib, maksimal 100 karakter');
      return repo.transaction((state) => {
        const scopedKey = `${actor.subject}:${key}`;
        const fingerprint = JSON.stringify(data);
        if (Object.hasOwn(state.idempotency, scopedKey)) {
          const previous = state.idempotency[scopedKey];
          if (previous.fingerprint !== fingerprint) fail('IDEMPOTENCY_CONFLICT', 'Key pernah dipakai untuk body berbeda');
          return { data: previous.data, replayed: true };
        }
        const source = find(state.accounts, data.fromAccountId, 'Rekening sumber');
        const target = find(state.accounts, data.toAccountId, 'Rekening tujuan');
        owner(actor, source.customerId);
        if (source === target) fail('VALIDATION_ERROR', 'Rekening sumber dan tujuan harus berbeda');
        if ([source, target].some((row) => row.status !== 'ACTIVE')) fail('ACCOUNT_BLOCKED', 'Rekening tidak aktif');
        const amount = cents(data.amount);
        if (amount > 2500000000n) fail('LIMIT_EXCEEDED', 'Limit demo Rp25 juta');
        if (cents(source.balance) < amount) fail('INSUFFICIENT_FUNDS', 'Saldo demo tidak cukup');
        source.balance = decimal(cents(source.balance) - amount);
        target.balance = decimal(cents(target.balance) + amount);
        const record = { id: state.nextTransfer++, ...data, status: 'SUCCESS', createdAt: new Date().toISOString() };
        state.transfers.push(record);
        for (const [accountId, type] of [[source.id, 'DEBIT'], [target.id, 'CREDIT']]) {
          state.transactions.push({ id: state.transactions.length + 1, accountId, type, amount: data.amount, transferId: record.id, createdAt: record.createdAt });
        }
        state.idempotency[scopedKey] = { fingerprint, data: record };
        return { data: record, replayed: false };
      });
    },
    async getTransfer(actor, id) {
      const state = repo.read();
      const row = find(state.transfers, id, 'Transfer');
      owner(actor, find(state.accounts, row.fromAccountId, 'Rekening sumber').customerId);
      return row;
    },
  };
}
