// Rekonstruksi data latihan, bukan salinan seed internal pelatihan.
export const cents = (value) => {
  const text = String(value);
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(text))
    throw new Error("Nilai uang tidak valid");
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};
export const money = (value) => {
  const n = BigInt(value);
  return (n / 100n).toString() + "." + (n % 100n).toString().padStart(2, "0");
};
export const jakartaTime = () =>
  new Date(Date.now() + 7 * 3600000).toISOString().replace("Z", "+07:00");
export function fixture() {
  const branches = ["Jakarta", "Bandung", "Surabaya"].map((name, i) => ({
    id: i + 1,
    code: "BR00" + (i + 1),
    name,
  }));
  const customers = [
    "Rina",
    "Sari",
    "Dewi",
    "Maya",
    "Budi",
    "Wati",
    "Andi",
    "Citra",
    "Eka",
    "Farah",
    "Gita",
    "Hadi",
  ].map((name, i) => ({
    id: i + 1,
    cifNo: "CIF-SIM-" + String(i + 1).padStart(4, "0"),
    fullName: name + " Contoh",
    email: name.toLowerCase() + "@contoh.test",
    phone: "08123456" + String(i + 1).padStart(4, "0"),
    segment: i < 6 ? "UMKM" : "INDIVIDU",
    branchId: (i % 3) + 1,
    createdAt: "2026-01-01T07:00:00+07:00",
  }));
  const owners = [1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 2, 3];
  const balances = [
    14550000,
    15050000,
    20000000,
    24600000,
    ...Array(9).fill(15000000),
    8800000,
    0,
  ];
  const accounts = balances.map((balance, i) => ({
    id: i + 1,
    customerId: owners[i],
    accountNo: "SIM-" + String(1000001 + i),
    balance: balance + ".00",
    status: i === 10 ? "DIBLOKIR" : "AKTIF",
    branchId: customers[owners[i] - 1].branchId,
  }));
  const transactions = [];
  const refs = [1, 12, 23, 34, 45, 56, 67, 78, 96, 104, 110, 112];
  const amounts = [
    3000000, 2000000, 1000000, 1000000, 2450000, 3000000, 1000000, 1000000,
    3450000, 1000000, 5000000, 3350000,
  ];
  const types = [
    "SETOR",
    "SETOR",
    "SETOR",
    "SETOR",
    "SETOR",
    "TRANSFER_MASUK",
    "TARIK",
    "TARIK",
    "SETOR",
    "TARIK",
    "SETOR",
    "TRANSFER_KELUAR",
  ];
  function add(ref, accountId, type, amount, date) {
    transactions.push({
      id: ref,
      accountId,
      txnType: type,
      category: type.startsWith("TRANSFER") ? "TRANSFER" : "TUNAI",
      amount: money(amount),
      txnAt: date + "T10:00:00+07:00",
      description: "Mutasi latihan",
      refNo: "REF-SIM-" + String(ref).padStart(6, "0"),
    });
  }
  refs.forEach((ref, i) =>
    add(
      ref,
      1,
      types[i],
      BigInt(amounts[i]) * 100n,
      i < 8
        ? "2026-02-" + String(i + 1).padStart(2, "0")
        : ["2026-03-01", "2026-03-10", "2026-03-20", "2026-03-25"][i - 8],
    ),
  );
  const free = Array.from({ length: 125 }, (_, i) => i + 1).filter(
    (n) => !refs.includes(n),
  );
  let cursor = 0;
  for (let id = 2; id <= 14; id++) {
    const count = id === 14 ? 5 : 9,
      balance = cents(accounts[id - 1].balance),
      part = balance / BigInt(count);
    for (let i = 0; i < count; i++)
      add(
        free[cursor++],
        id,
        "SETOR",
        i === count - 1 ? balance - part * BigInt(count - 1) : part,
        "2026-02-" + String(i + 1).padStart(2, "0"),
      );
  }
  const products = [1, 2, 3].map((id) => ({
    id,
    sellerId: 1,
    sku: "SKU-SEED-" + id,
    productName: "Produk Latihan " + id,
    price: "15000.00",
    stock: 5,
  }));
  return {
    branches,
    customers,
    accounts,
    transactions: transactions.sort((a, b) => a.id - b.id),
    products,
    nextCustomer: 13,
    nextProduct: 4,
    nextTransfer: 100001,
  };
}
