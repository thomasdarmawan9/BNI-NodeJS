export function createRepository() {
  let state = {
    customers: [
      { id: 7, name: 'Rina Contoh', email: 'rina@example.test', phone: '0800000001', segment: 'UMKM', status: 'ACTIVE', version: 1 },
      { id: 8, name: 'Budi Contoh', email: 'budi@example.test', segment: 'INDIVIDU', status: 'ACTIVE', version: 1 },
      { id: 9, name: 'Citra Contoh', email: 'citra@example.test', segment: 'UMKM', status: 'INACTIVE', version: 1 },
    ],
    accounts: [
      { id: 3, customerId: 7, accountNo: '1234567890', type: 'SAVINGS', balance: '14550000.00', currency: 'IDR', status: 'ACTIVE', openedAt: '2026-01-02T09:15:00+07:00' },
      { id: 4, customerId: 8, accountNo: '1234567891', type: 'SAVINGS', balance: '5000000.00', currency: 'IDR', status: 'ACTIVE', openedAt: '2026-01-03T09:15:00+07:00' },
    ],
    transactions: [], transfers: [], idempotency: {}, nextCustomer: 10, nextAccount: 5, nextTransfer: 981,
  };
  let queue = Promise.resolve();
  return {
    read() { return structuredClone(state); },
    // Commit satu snapshot hanya setelah semua business rule sukses.
    // Callback sinkron memastikan pembaca tidak melihat separuh update.
    transaction(task) {
      const result = queue.then(() => {
        const draft = structuredClone(state);
        const value = task(draft);
        if (value && typeof value.then === 'function') throw new TypeError('Transaction callback harus sinkron');
        const detached = structuredClone(value);
        state = draft;
        return detached;
      });
      queue = result.catch(() => {});
      return result;
    },
  };
}
