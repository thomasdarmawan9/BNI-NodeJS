import { BusinessError, NotFoundError } from '../errors.js';
import { maskAccount } from '../lib/format.js';

function present(account) {
  return {
    id: account.id, customerId: account.customerId, maskedNo: maskAccount(account.accountNo),
    holderName: account.holderName, type: account.type, status: account.status,
    balance: account.status === 'ACTIVE' ? account.balance : null,
  };
}

export function createAccountsService(repo) {
  async function find(id) {
    const account = await repo.findById(id);
    if (!account) throw new NotFoundError('ACCOUNT');
    return account;
  }
  return {
    async getById(id) { return present(await find(id)); },
    async getBalance(id) {
      const account = await find(id);
      if (account.status === 'BLOCKED') throw new BusinessError('ACCOUNT_BLOCKED');
      return { id, balance: account.balance, currency: 'IDR' };
    },
    async list({ customerId, type } = {}) {
      const accounts = await repo.list();
      return accounts.filter((row) => (customerId === undefined || row.customerId === customerId) &&
        (type === undefined || row.type === type)).map(present);
    },
    async summary() {
      const accounts = await repo.list();
      const active = accounts.filter((row) => row.status === 'ACTIVE');
      return {
        total: accounts.length, active: active.length, blocked: accounts.length - active.length,
        totalActiveBalance: active.reduce((total, row) => total + row.balance, 0), currency: 'IDR',
      };
    },
    async transactions({ type, page, size }) {
      const filtered = (await repo.listTransactions()).filter((row) => !type || row.type === type);
      return { data: filtered.slice((page - 1) * size, page * size), page, size, total: filtered.length };
    },
  };
}
