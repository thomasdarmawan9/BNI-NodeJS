import { it, expect, jest } from "@jest/globals";
import { UniqueConstraintError } from "sequelize";
import { createTransferService } from "../../src/idempotency/service.js";
it("error non-unique diteruskan; unique di tabel lain bukan replay", async () => {
  const user = { id: 1, role: "CUSTOMER" },
    data = { fromAccountId: 1, toAccountId: 2, amount: "1" };
  const original = new Error("database down");
  const repo = {
    managed: async () => {
      throw original;
    },
  };
  await expect(
    createTransferService(repo, {}).execute(user, data, "key"),
  ).rejects.toBe(original);
  repo.managed = async () => {
    throw new UniqueConstraintError();
  };
  await expect(
    createTransferService(repo, { findOne: async () => null }).execute(
      user,
      data,
      "key",
    ),
  ).rejects.toBeInstanceOf(UniqueConstraintError);
});
it("record yang belum selesai memberi 409", async () => {
  let fingerprint;
  const repo = { managed: async (callback) => callback({}) };
  const Request = {
    create: jest.fn(async (data) => {
      fingerprint = data.fingerprint;
      throw new UniqueConstraintError();
    }),
    findOne: async () => ({ fingerprint, responseJson: null }),
  };
  await expect(
    createTransferService(repo, Request).execute(
      { id: 1, role: "CUSTOMER" },
      { fromAccountId: 1, toAccountId: 2, amount: "1", description: "test" },
      "key",
    ),
  ).rejects.toMatchObject({ code: "REQUEST_IN_PROGRESS" });
});
