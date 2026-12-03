import * as v from "./validation.js";
// Service adalah batas validasi. Repository dapat diganti tanpa mengubah route/controller.
export function services(repo) {
  const page = (q) => v.paging.parse(q);
  return {
    branches: () => repo.branches(),
    customers: (q) => repo.customers(page(q)),
    customer: (id) => repo.customer(v.id.parse(id)),
    createCustomer: (data) => repo.createCustomer(v.customer.parse(data)),
    updateCustomer: (id, data) =>
      repo.updateCustomer(v.id.parse(id), v.customer.parse(data)),
    deleteCustomer: (id) => repo.deleteCustomer(v.id.parse(id)),
    customerAccounts: (id) => repo.customerAccounts(v.id.parse(id)),
    account: (id) => repo.account(v.id.parse(id)),
    transactions: (id, q) => repo.transactions(v.id.parse(id), page(q)),
    transfer: (data) => repo.transfer(v.transfer.parse(data)),
    branchBalances: () => repo.branchBalances(),
    cashflow: (q) => repo.cashflow(page(q)),
    products: (q) => repo.products(page(q)),
    product: (id) => repo.product(v.id.parse(id)),
    createProduct: (data) => repo.createProduct(v.product.parse(data)),
    deleteProduct: (id) => repo.deleteProduct(v.id.parse(id)),
  };
}
