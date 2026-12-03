// Rekonstruksi data latihan, bukan salinan seed beku sesi 22 yang tidak ada di folder PPT.
// Angka dan contoh kunci sesuai PPT: 3/12/15/125, saldo 218 juta, 6 UMKM.
export function fixture() {
  const branches = ['Jakarta', 'Bandung', 'Surabaya'].map((city, index) => ({ id: index + 1, code: `KCP-SIM-0${index + 1}`, name: `Cabang Simulasi ${city}`, city }));
  const names = ['Rina', 'Budi', 'Citra', 'Dewi', 'Eka', 'Farah', 'Gita', 'Hadi', 'Indra', 'Joko', 'Kiki', 'Lina'];
  const customers = names.map((name, index) => ({ id: index + 1, cifNo: `CIF-SIM-${String(index + 1).padStart(4, '0')}`,
    fullName: `${name} Contoh`, email: `nasabah${index + 1}@example.test`, phone: index > 9 ? null : `08000000${String(index + 1).padStart(2, '0')}`,
    segment: index < 6 ? 'UMKM' : 'INDIVIDU', branchId: index % 3 + 1 }));
  const balances = [14550000, 10000000, 20000000, 24600000, ...Array(9).fill(15000000), 13850000, 0];
  const owners = [1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 2, 3];
  const accounts = balances.map((balance, index) => ({ id: index + 1, customerId: owners[index],
    accountNo: `SIM-${1000001 + index}`, product: index === 1 ? 'GIRO' : 'TABUNGAN', balance: `${balance}.00`, status: index === 13 ? 'DIBLOKIR' : 'AKTIF' }));
  const transactions = [];
  for (const account of accounts.slice(0, 14)) {
    const count = account.id === 14 ? 8 : 9;
    const amount = BigInt(account.balance.replace('.', ''));
    for (let index = 0; index < count; index++) {
      const value = amount / BigInt(count) + (BigInt(index) < amount % BigInt(count) ? 1n : 0n);
      const text = value.toString().padStart(3, '0');
      transactions.push({ id: transactions.length + 1, accountNo: account.accountNo, amount: `${text.slice(0, -2)}.${text.slice(-2)}`, type: 'CREDIT' });
    }
  }
  const orders = [
    { id: 1, customerName: 'Toko Contoh A', status: 'PAID', totalAmount: '150000.00' },
    { id: 2, customerName: 'Toko Contoh B', status: 'NEW', totalAmount: '50000.00' },
    { id: 3, customerName: 'Toko Contoh C', status: 'PAID', totalAmount: '75000.00' },
  ];
  const items = [
    { id: 1, orderId: 1, productName: 'Buku', quantity: 2, unitPrice: '50000.00' },
    { id: 2, orderId: 1, productName: 'Tas', quantity: 1, unitPrice: '50000.00' },
    { id: 3, orderId: 2, productName: 'Buku', quantity: 1, unitPrice: '50000.00' },
    { id: 4, orderId: 3, productName: 'Koper', quantity: 1, unitPrice: '75000.00' },
  ];
  return { branches, customers, accounts, transactions, orders, items };
}
