import { DataTypes as D } from "sequelize";
export function userModel(s, Customer) {
  const User = s.define(
    "User",
    {
      id: {
        type: D.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        field: "USER_ID",
      },
      username: {
        type: D.STRING(60),
        allowNull: false,
        unique: "UQ_S36_USERS_USERNAME",
        field: "USERNAME",
      },
      passwordHash: {
        type: D.STRING(60),
        allowNull: false,
        field: "PASSWORD_HASH",
      },
      role: {
        type: D.STRING(10),
        allowNull: false,
        defaultValue: "CUSTOMER",
        field: "ROLE",
        validate: { isIn: [["ADMIN", "TELLER", "CUSTOMER"]] },
      },
      customerId: {
        type: D.INTEGER,
        field: "CUSTOMER_ID",
        references: { model: Customer, key: "CUSTOMER_ID" },
      },
      isActive: {
        type: D.INTEGER,
        defaultValue: 1,
        allowNull: false,
        field: "IS_ACTIVE",
        validate: { isIn: [[0, 1]] },
      },
    },
    {
      tableName: "S36_USERS",
      timestamps: false,
      defaultScope: { attributes: { exclude: ["passwordHash"] } },
      scopes: {
        credentials: {
          attributes: [
            "id",
            "username",
            "passwordHash",
            "role",
            "customerId",
            "isActive",
          ],
        },
      },
    },
  );
  User.belongsTo(Customer, {
    as: "customer",
    foreignKey: "customerId",
    onDelete: "RESTRICT",
  });
  return User;
}
