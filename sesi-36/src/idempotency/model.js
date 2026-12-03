import { DataTypes as D } from "sequelize";
export function requestModel(s, User) {
  const Request = s.define(
    "TransferRequest",
    {
      userId: {
        type: D.INTEGER,
        allowNull: false,
        primaryKey: true,
        field: "USER_ID",
        references: { model: User, key: "USER_ID" },
      },
      key: {
        type: D.STRING(100),
        allowNull: false,
        primaryKey: true,
        field: "REQUEST_KEY",
      },
      fingerprint: {
        type: D.STRING(64),
        allowNull: false,
        field: "FINGERPRINT",
      },
      responseJson: { type: D.STRING(2000), field: "RESPONSE_JSON" },
    },
    { tableName: "S36_TRANSFER_REQUESTS", timestamps: false },
  );
  return Request;
}
