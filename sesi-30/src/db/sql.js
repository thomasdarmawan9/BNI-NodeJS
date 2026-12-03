export const SQL = Object.freeze({
  health: `SELECT TO_CHAR(SYSTIMESTAMP AT TIME ZONE '+07:00', 'YYYY-MM-DD"T"HH24:MI:SSTZH:TZM') AS db_time FROM dual`,
  counts: `SELECT (SELECT COUNT(*) FROM branches) AS branches,
    (SELECT COUNT(*) FROM customers) AS customers, (SELECT COUNT(*) FROM accounts) AS accounts,
    (SELECT COUNT(*) FROM transactions) AS transactions,
    (SELECT TO_CHAR(SUM(balance), 'FM999999999999990.00', 'NLS_NUMERIC_CHARACTERS=''.,''') FROM accounts) AS total_balance FROM dual`,
  customers: `SELECT c.customer_id, c.cif_no, c.full_name, c.segment, b.branch_code
    FROM customers c JOIN branches b ON b.branch_id = c.branch_id
    WHERE (:segment IS NULL OR c.segment = :segment)
      AND (:q IS NULL OR UPPER(c.full_name) LIKE '%' || UPPER(:q) || '%')
    ORDER BY c.customer_id`,
  customer: `SELECT c.customer_id, c.cif_no, c.full_name, c.segment, b.branch_code
    FROM customers c JOIN branches b ON b.branch_id = c.branch_id WHERE c.customer_id = :id`,
  accounts: `SELECT account_id, account_no, product, balance, status FROM accounts WHERE customer_id = :id ORDER BY account_id`,
  orders: `SELECT order_id, customer_name, status, total_amount FROM mkt_orders
    WHERE (:status IS NULL OR status = :status) ORDER BY order_id`,
  order: `SELECT order_id, customer_name, status, total_amount FROM mkt_orders WHERE order_id = :id`,
  items: `SELECT item_id, order_id, product_name, quantity, unit_price FROM mkt_order_items WHERE order_id = :id ORDER BY item_id`,
});
