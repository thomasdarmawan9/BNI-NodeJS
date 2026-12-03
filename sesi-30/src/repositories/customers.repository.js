import { SQL } from '../db/sql.js';

export function number(value) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) throw new Error('ID/count di luar safe integer');
  return parsed;
}
export const toCustomer = (row) => ({ id: number(row.CUSTOMER_ID), cifNo: row.CIF_NO, fullName: row.FULL_NAME, segment: row.SEGMENT, branchCode: row.BRANCH_CODE });
export const toAccount = (row) => ({ id: number(row.ACCOUNT_ID), accountNo: row.ACCOUNT_NO, product: row.PRODUCT, balance: String(row.BALANCE), status: row.STATUS });
export function createCustomersRepository(db) {
  return {
    async list({ segment, q }) { return (await db.query(SQL.customers, { segment, q })).rows.map(toCustomer); },
    async get(id) { const row = (await db.query(SQL.customer, { id })).rows[0]; return row ? toCustomer(row) : undefined; },
    async accounts(id) { return (await db.query(SQL.accounts, { id })).rows.map(toAccount); },
  };
}
