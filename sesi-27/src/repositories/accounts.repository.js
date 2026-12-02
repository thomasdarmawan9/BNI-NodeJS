// Data dummy; setiap createApp mendapat salinan sendiri. Tidak perlu database.
const seedAccounts = [
  { id: 7, customerId: 1, accountNo: '1234567890', holderName: 'Ayu Pratama', type: 'SAV', status: 'ACTIVE', balance: 5_000_000 },
  { id: 8, customerId: 1, accountNo: '1234567891', holderName: 'Ayu Pratama', type: 'GIRO', status: 'BLOCKED', balance: 1_000_000 },
  { id: 9, customerId: 2, accountNo: '1234567892', holderName: 'Budi Santoso', type: 'SAV', status: 'ACTIVE', balance: 2_500_000 },
];
const seedTransactions = [
  { id: 'TRX-001', type: 'CREDIT', amount: 500_000, date: '2026-11-20' },
  { id: 'TRX-002', type: 'DEBIT', amount: 125_000, date: '2026-11-21' },
  { id: 'TRX-003', type: 'CREDIT', amount: 250_000, date: '2026-11-22' },
];

export function createAccountsRepository({ accounts = seedAccounts, transactions = seedTransactions } = {}) {
  const rows = structuredClone(accounts);
  const txns = structuredClone(transactions);
  return {
    async findById(id) { return structuredClone(rows.find((row) => row.id === id)); },
    async list() { return structuredClone(rows); },
    async listTransactions() { return structuredClone(txns); },
  };
}
