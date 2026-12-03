import { fixture } from '../../fixtures/data.js';
import { SQL } from './sql.js';

// Adapter fixture terbatas untuk demo; tidak mengklaim mengeksekusi SQL Oracle.
export function createDemoDatabase() {
  const data = fixture();
  const customer = (row) => ({ CUSTOMER_ID: String(row.id), CIF_NO: row.cifNo, FULL_NAME: row.fullName,
    SEGMENT: row.segment, BRANCH_CODE: data.branches.find((branch) => branch.id === row.branchId).code });
  const order = (row) => ({ ORDER_ID: String(row.id), CUSTOMER_NAME: row.customerName, STATUS: row.status, TOTAL_AMOUNT: row.totalAmount });
  return {
    kind: 'demo', async initPool() {}, async closePool() {}, poolStatus: () => null,
    async query(sql, binds = {}) {
      let rows;
      if (sql === SQL.health) rows = [{ DB_TIME: `${new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19)}+07:00` }];
      else if (sql === SQL.counts) {
        const total = data.accounts.reduce((sum, row) => sum + BigInt(row.balance.replace('.', '')), 0n).toString().padStart(3, '0');
        rows = [{ BRANCHES: String(data.branches.length), CUSTOMERS: String(data.customers.length), ACCOUNTS: String(data.accounts.length),
          TRANSACTIONS: String(data.transactions.length), TOTAL_BALANCE: `${total.slice(0, -2)}.${total.slice(-2)}` }];
      }
      else if (sql === SQL.customers) rows = data.customers.filter((row) => (!binds.segment || row.segment === binds.segment) &&
        (!binds.q || row.fullName.toLowerCase().includes(binds.q.toLowerCase()))).map(customer);
      else if (sql === SQL.customer) rows = data.customers.filter((row) => row.id === binds.id).map(customer);
      else if (sql === SQL.accounts) rows = data.accounts.filter((row) => row.customerId === binds.id).map((row) => ({ ACCOUNT_ID: String(row.id), ACCOUNT_NO: row.accountNo, PRODUCT: row.product, BALANCE: row.balance, STATUS: row.status }));
      else if (sql === SQL.orders) rows = data.orders.filter((row) => !binds.status || row.status === binds.status).map(order);
      else if (sql === SQL.order) rows = data.orders.filter((row) => row.id === binds.id).map(order);
      else if (sql === SQL.items) rows = data.items.filter((row) => row.orderId === binds.id).map((row) => ({ ITEM_ID: String(row.id), ORDER_ID: String(row.orderId), PRODUCT_NAME: row.productName, QUANTITY: String(row.quantity), UNIT_PRICE: row.unitPrice }));
      else throw new Error('Demo hanya mendukung query latihan yang terdaftar');
      return { rows };
    },
  };
}
