import { SQL } from '../db/sql.js';
import { number } from './customers.repository.js';

export const toOrder = (row) => ({ id: number(row.ORDER_ID), customerName: row.CUSTOMER_NAME, status: row.STATUS, totalAmount: String(row.TOTAL_AMOUNT) });
export const toItem = (row) => ({ id: number(row.ITEM_ID), orderId: number(row.ORDER_ID), productName: row.PRODUCT_NAME, quantity: number(row.QUANTITY), unitPrice: String(row.UNIT_PRICE) });
export function createAlpRepository(db) {
  return {
    async list(status) { return (await db.query(SQL.orders, { status })).rows.map(toOrder); },
    async get(id) { const row = (await db.query(SQL.order, { id })).rows[0]; return row ? toOrder(row) : undefined; },
    async items(id) { return (await db.query(SQL.items, { id })).rows.map(toItem); },
  };
}
