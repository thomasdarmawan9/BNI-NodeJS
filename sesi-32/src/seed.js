export async function seed(sequelize, m) {
  if (await m.Customer.count()) return;
  // Identity ID selalu dihasilkan database; tidak menggeser sequence lewat ID eksplisit.
  await sequelize.transaction(async (t) => {
    const options = { transaction: t };
    const a = await m.Customer.create(
      {
        fullName: "Rina Contoh",
        email: "rina@contoh.test",
        dailyLimit: 10000000,
      },
      options,
    );
    const b = await m.Customer.create(
      {
        fullName: "Dewi Contoh",
        email: "dewi@contoh.test",
        dailyLimit: 5000000,
      },
      options,
    );
    await m.Customer.create(
      {
        fullName: "Maya Contoh",
        email: "maya@contoh.test",
        dailyLimit: 1000000,
      },
      options,
    );
    await a.createProfile({ address: "Jakarta" }, options);
    const ac = await a.createAccount(
      { accountNo: "ORM-100001", balance: 14550000, status: "AKTIF" },
      options,
    );
    const bc = await a.createAccount(
      { accountNo: "ORM-100002", balance: 15050000, status: "AKTIF" },
      options,
    );
    await b.createAccount(
      { accountNo: "ORM-100003", balance: 5000000, status: "DIBLOKIR" },
      options,
    );
    await ac.createTransaction(
      {
        txnType: "SETOR",
        amount: 14550000,
        txnAt: new Date("2026-03-01T03:00:00Z"),
        refNo: "ORM-SEED-1",
      },
      options,
    );
    await bc.createTransaction(
      {
        txnType: "SETOR",
        amount: 15050000,
        txnAt: new Date("2026-03-02T03:00:00Z"),
        refNo: "ORM-SEED-2",
      },
      options,
    );
    const p = await m.Product.create(
      { code: "TABUNGAN", name: "Tabungan Latihan" },
      options,
    );
    const q = await m.Product.create(
      { code: "DEPOSITO", name: "Deposito Latihan" },
      options,
    );
    await a.addProduct(p, {
      ...options,
      through: {
        status: "AKTIF",
        subscribedAt: new Date("2026-03-01T00:00:00Z"),
      },
    });
    await a.addProduct(q, { ...options, through: { status: "AKTIF" } });
    await b.addProduct(p, { ...options, through: { status: "AKTIF" } });
    await m.Note.create({ text: "Catatan versi awal" }, options);
  });
}
