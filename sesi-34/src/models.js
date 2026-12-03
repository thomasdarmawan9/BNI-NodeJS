import { DataTypes as D } from "sequelize";
const pk = (field) => ({
  type: D.INTEGER,
  primaryKey: true,
  autoIncrement: true,
  field,
});
const integer = (field) => ({ type: D.INTEGER, allowNull: false, field });
const text = (field, length = 100) => ({
  type: D.STRING(length),
  allowNull: false,
  field,
});
const decimal = (field) => ({
  type: D.DECIMAL(15, 2),
  allowNull: false,
  field,
});
export function models(s) {
  const options = (tableName) => ({ tableName, timestamps: false });
  const Branch = s.define(
    "Branch",
    {
      id: { ...pk("BRANCH_ID"), autoIncrement: false },
      code: text("BRANCH_CODE", 10),
      name: text("BRANCH_NAME"),
    },
    options("BRANCHES"),
  );
  const Customer = s.define(
    "Customer",
    {
      id: pk("CUSTOMER_ID"),
      cifNo: { ...text("CIF_NO", 50), unique: "UQ_CUSTOMERS_CIF" },
      fullName: text("FULL_NAME"),
      email: {
        ...text("EMAIL", 150),
        unique: "UQ_CUSTOMERS_EMAIL",
        validate: { isEmail: true },
      },
      phone: { type: D.STRING(30), field: "PHONE" },
      segment: text("SEGMENT", 20),
      branchId: integer("BRANCH_ID"),
      createdAt: {
        type: D.DATE,
        field: "CREATED_AT",
        allowNull: false,
        defaultValue: D.NOW,
      },
    },
    options("CUSTOMERS"),
  );
  const Account = s.define(
    "Account",
    {
      id: pk("ACCOUNT_ID"),
      customerId: integer("CUSTOMER_ID"),
      accountNo: { ...text("ACCOUNT_NO", 30), unique: "UQ_ACCOUNTS_NO" },
      branchId: integer("BRANCH_ID"),
      balance: decimal("BALANCE"),
      status: text("STATUS", 20),
    },
    options("ACCOUNTS"),
  );
  const Transaction = s.define(
    "Transaction",
    {
      id: pk("TXN_ID"),
      accountId: integer("ACCOUNT_ID"),
      txnType: text("TXN_TYPE", 25),
      category: text("CATEGORY", 20),
      amount: decimal("AMOUNT"),
      txnAt: { type: D.DATE, allowNull: false, field: "TXN_AT" },
      description: { type: D.STRING(200), field: "DESCRIPTION" },
      refNo: { ...text("REF_NO", 60), unique: true },
    },
    options("TRANSACTIONS"),
  );
  const Seller = s.define(
    "Seller",
    {
      id: { ...pk("SELLER_ID"), autoIncrement: false },
      name: text("SELLER_NAME"),
    },
    options("MKT_SELLERS"),
  );
  const Product = s.define(
    "Product",
    {
      id: pk("PRODUCT_ID"),
      sellerId: integer("SELLER_ID"),
      sku: { ...text("SKU", 50), unique: "UQ_MKT_PRODUCTS_SKU" },
      productName: text("PRODUCT_NAME"),
      price: decimal("PRICE"),
      stock: integer("STOCK"),
    },
    options("MKT_PRODUCTS"),
  );
  const Order = s.define(
    "Order",
    {
      id: pk("ORDER_ID"),
      customerName: { ...text("CUSTOMER_NAME"), unique: true },
      status: text("STATUS", 20),
      totalAmount: {
        type: D.DECIMAL(18, 2),
        allowNull: false,
        field: "TOTAL_AMOUNT",
      },
    },
    options("MKT_ORDERS"),
  );
  const Item = s.define(
    "Item",
    {
      id: pk("ITEM_ID"),
      orderId: integer("ORDER_ID"),
      productName: text("PRODUCT_NAME"),
      quantity: integer("QUANTITY"),
      unitPrice: {
        type: D.DECIMAL(18, 2),
        allowNull: false,
        field: "UNIT_PRICE",
      },
    },
    options("MKT_ORDER_ITEMS"),
  );
  Branch.hasMany(Customer, {
    as: "customers",
    foreignKey: "branchId",
    onDelete: "RESTRICT",
  });
  Customer.belongsTo(Branch, { as: "branch", foreignKey: "branchId" });
  Customer.hasMany(Account, {
    as: "accounts",
    foreignKey: "customerId",
    onDelete: "RESTRICT",
  });
  Account.belongsTo(Customer, { as: "customer", foreignKey: "customerId" });
  Branch.hasMany(Account, {
    as: "accounts",
    foreignKey: "branchId",
    onDelete: "RESTRICT",
  });
  Account.hasMany(Transaction, {
    as: "transactions",
    foreignKey: "accountId",
    onDelete: "RESTRICT",
  });
  Transaction.belongsTo(Account, { as: "account", foreignKey: "accountId" });
  Seller.hasMany(Product, {
    as: "products",
    foreignKey: "sellerId",
    onDelete: "RESTRICT",
  });
  Product.belongsTo(Seller, { as: "seller", foreignKey: "sellerId" });
  Order.hasMany(Item, {
    as: "items",
    foreignKey: "orderId",
    onDelete: "RESTRICT",
  });
  Item.belongsTo(Order, { as: "order", foreignKey: "orderId" });
  return {
    Branch,
    Customer,
    Account,
    Transaction,
    Seller,
    Product,
    Order,
    Item,
  };
}
