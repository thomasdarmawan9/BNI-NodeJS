export const etag = (customer) => `"customer-${customer.id}-v${customer.version}"`;
export function customerView({ version, ...customer }) { return customer; }
export function accountView({ accountNo, ...account }) {
  return { ...account, accountNo: accountNo.slice(-4).padStart(accountNo.length, '*') };
}
