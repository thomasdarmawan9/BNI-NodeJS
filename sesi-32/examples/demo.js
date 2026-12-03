import { runtime } from "../src/runtime.js";
const r = await runtime(),
  { Customer, Account, Product } = r.models;
try {
  console.log("Model Class dan define:", Customer.name, Account.name);
  const customer = await Customer.findOne({
    where: { email: "rina@contoh.test" },
  });
  console.log("Lazy getProfile:", (await customer.getProfile()).toJSON());
  console.log("Lazy countAccounts:", await customer.countAccounts());
  console.log(
    "Eager nested:",
    (await r.service.customer(customer.id)).toJSON(),
  );
  console.log("N+1 dibanding eager:", await r.service.nPlusOne());
  console.log("Cursor:", await r.service.cursor({ pageSize: "2" }));
  console.log("Bind report:", await r.service.report("1000000.00"));
  console.log("Aggregate ORM:", {
    count: await Account.count(),
    sum: await Account.sum("balance"),
    max: await Account.max("balance"),
  });
  await Customer.increment("dailyLimit", { by: 1, where: { id: customer.id } });
  await Customer.decrement("dailyLimit", { by: 1, where: { id: customer.id } });
  console.log(
    "Increment/decrement atomik: dailyLimit kembali",
    (await customer.reload()).dailyLimit,
  );
  const product = await Product.findOne();
  console.log("Mixin hasProduct:", await customer.hasProduct(product.id));
  console.log(
    "Transfer managed:",
    await r.service.transfer({
      fromAccountId: 1,
      toAccountId: 2,
      amount: "250000.00",
    }),
  );
  console.log("Unmanaged rollback:", await r.service.unmanagedRollback());
} finally {
  await r.close();
}
