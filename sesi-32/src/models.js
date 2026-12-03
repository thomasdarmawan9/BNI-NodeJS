import { Model, DataTypes as D } from "sequelize";
const pk = () => ({
  type: D.INTEGER,
  autoIncrement: true,
  primaryKey: true,
  field: "ID",
});
const fk = (field) => ({ type: D.INTEGER, allowNull: false, field });
export function models(sequelize) {
  // Tidak ada class field: getter/setter atribut dipasang oleh Sequelize.
  class Customer extends Model {}
  Customer.init(
    {
      id: pk(),
      fullName: {
        type: D.STRING(100),
        allowNull: false,
        field: "FULL_NAME",
        validate: { len: [2, 100] },
      },
      email: {
        type: D.STRING(150),
        allowNull: false,
        unique: true,
        field: "EMAIL",
        validate: { isEmail: true },
      },
      dailyLimit: {
        type: D.INTEGER,
        allowNull: false,
        defaultValue: 10000000,
        field: "DAILY_LIMIT",
        validate: { isInt: true, min: 0, max: 100000000 },
      },
    },
    {
      sequelize,
      modelName: "Customer",
      tableName: "S32_CUSTOMERS",
      timestamps: false,
      validate: {
        largeLimitName() {
          if (this.dailyLimit > 50000000 && this.fullName.length < 5)
            throw new Error("Nama lengkap diperlukan untuk limit besar");
        },
      },
    },
  );
  const Profile = sequelize.define(
    "Profile",
    {
      id: pk(),
      customerId: { ...fk("CUSTOMER_ID"), unique: true },
      address: { type: D.STRING(200), allowNull: false, field: "ADDRESS" },
    },
    { tableName: "S32_PROFILES", timestamps: false },
  );
  const Account = sequelize.define(
    "Account",
    {
      id: pk(),
      customerId: fk("CUSTOMER_ID"),
      accountNo: {
        type: D.STRING(30),
        allowNull: false,
        unique: true,
        field: "ACCOUNT_NO",
      },
      balance: {
        type: D.DECIMAL(15, 2),
        allowNull: false,
        field: "BALANCE",
        validate: { min: 0 },
      },
      status: {
        type: D.STRING(20),
        allowNull: false,
        defaultValue: "AKTIF",
        field: "STATUS",
        validate: { isIn: [["AKTIF", "DIBLOKIR", "DITUTUP"]] },
      },
    },
    { tableName: "S32_ACCOUNTS", timestamps: false },
  );
  const Transaction = sequelize.define(
    "Transaction",
    {
      id: pk(),
      accountId: fk("ACCOUNT_ID"),
      txnType: { type: D.STRING(25), allowNull: false, field: "TXN_TYPE" },
      amount: { type: D.DECIMAL(15, 2), allowNull: false, field: "AMOUNT" },
      txnAt: { type: D.DATE, allowNull: false, field: "TXN_AT" },
      refNo: {
        type: D.STRING(60),
        allowNull: false,
        unique: true,
        field: "REF_NO",
      },
    },
    { tableName: "S32_TRANSACTIONS", timestamps: false },
  );
  const Product = sequelize.define(
    "Product",
    {
      id: pk(),
      code: {
        type: D.STRING(30),
        allowNull: false,
        unique: true,
        field: "CODE",
      },
      name: { type: D.STRING(100), allowNull: false, field: "NAME" },
    },
    { tableName: "S32_PRODUCTS", timestamps: false },
  );
  const CustomerProduct = sequelize.define(
    "CustomerProduct",
    {
      customerId: { ...fk("CUSTOMER_ID"), primaryKey: true },
      productId: { ...fk("PRODUCT_ID"), primaryKey: true },
      subscribedAt: {
        type: D.DATE,
        allowNull: false,
        defaultValue: D.NOW,
        field: "SUBSCRIBED_AT",
      },
      status: {
        type: D.STRING(20),
        allowNull: false,
        defaultValue: "AKTIF",
        field: "STATUS",
        validate: { isIn: [["AKTIF", "NONAKTIF"]] },
      },
    },
    { tableName: "S32_CUSTOMER_PRODUCTS", timestamps: false },
  );
  const Note = sequelize.define(
    "Note",
    {
      id: pk(),
      text: { type: D.STRING(100), allowNull: false, field: "TEXT" },
      version: {
        type: D.INTEGER,
        allowNull: false,
        defaultValue: 0,
        field: "VERSION",
      },
    },
    { tableName: "S32_NOTES", timestamps: false, version: true },
  );
  Customer.hasOne(Profile, {
    foreignKey: "customerId",
    as: "profile",
    onDelete: "RESTRICT",
  });
  Profile.belongsTo(Customer, { foreignKey: "customerId", as: "customer" });
  Customer.hasMany(Account, {
    foreignKey: "customerId",
    as: "accounts",
    onDelete: "RESTRICT",
  });
  Account.belongsTo(Customer, { foreignKey: "customerId", as: "customer" });
  Account.hasMany(Transaction, {
    foreignKey: "accountId",
    as: "transactions",
    onDelete: "RESTRICT",
  });
  Transaction.belongsTo(Account, { foreignKey: "accountId", as: "account" });
  Customer.belongsToMany(Product, {
    through: CustomerProduct,
    foreignKey: "customerId",
    otherKey: "productId",
    as: "products",
    onDelete: "RESTRICT",
  });
  Product.belongsToMany(Customer, {
    through: CustomerProduct,
    foreignKey: "productId",
    otherKey: "customerId",
    as: "customers",
    onDelete: "RESTRICT",
  });
  return {
    Customer,
    Profile,
    Account,
    Transaction,
    Product,
    CustomerProduct,
    Note,
  };
}
