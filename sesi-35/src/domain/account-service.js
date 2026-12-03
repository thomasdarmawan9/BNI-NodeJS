import { AppError, missing } from "../errors.js";
export function createAccountService(repo) {
  return {
    async getBalance(id) {
      const account = await repo.findById(id);
      if (!account) throw missing();
      if (account.status !== "AKTIF")
        throw new AppError(409, "ACCOUNT_BLOCKED", "Rekening tidak aktif");
      return account.balance;
    },
  };
}
