import { createHash } from "node:crypto";
import { UniqueConstraintError } from "sequelize";
import { AppError } from "../errors.js";
import { cents, money } from "../fixture.js";
import { assertTransferLimit } from "../domain/limit.js";
import { assertOwner } from "../auth/middleware.js";
export function createTransferService(repo, Request) {
  return {
    async execute(user, input, key, hooks = {}) {
      const data = {
        fromAccountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        amount: money(cents(input.amount)),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
      };
      assertTransferLimit(user.role, cents(data.amount));
      const authorize = (from) => assertOwner(user, from);
      if (key === undefined)
        return repo.transfer(data, { ...hooks, authorize });
      if (typeof key !== "string" || !/^[A-Za-z0-9._:-]{1,100}$/.test(key))
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Idempotency-Key tidak valid",
        );
      const fingerprint = createHash("sha256")
        .update(JSON.stringify(data))
        .digest("hex");
      try {
        return await repo.managed(async (transaction) => {
          // PK (user,key) memblokir request kembar sampai transaksi pertama selesai.
          const record = await Request.create(
            { userId: user.id, key, fingerprint },
            { transaction },
          );
          const response = await repo.transfer(data, {
            ...hooks,
            authorize,
            transaction,
          });
          await record.update(
            { responseJson: JSON.stringify(response) },
            { transaction },
          );
          return response;
        });
      } catch (error) {
        if (!(error instanceof UniqueConstraintError)) throw error;
        const prior = await Request.findOne({
          where: { userId: user.id, key },
        });
        if (!prior) throw error; // Unique pada data lain tidak boleh dianggap replay.
        if (prior.fingerprint !== fingerprint)
          throw new AppError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "Key sudah dipakai untuk body berbeda",
          );
        if (!prior.responseJson)
          throw new AppError(
            409,
            "REQUEST_IN_PROGRESS",
            "Request belum selesai",
          );
        return JSON.parse(prior.responseJson);
      }
    },
  };
}
