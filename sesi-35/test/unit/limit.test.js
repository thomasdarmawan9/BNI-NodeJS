import { describe, it, expect, jest } from "@jest/globals";
import {
  checkLimit,
  validateAmount,
  assertTransferLimit,
} from "../../src/domain/limit.js";
import { createAccountService } from "../../src/domain/account-service.js";
describe("Batas nominal dan satuan uang", () => {
  it("CUSTOMER tepat batas, satu Rupiah dan satu sen di atas batas", () => {
    expect(() => checkLimit("CUSTOMER", 25_000_000)).not.toThrow();
    expect(() => checkLimit("CUSTOMER", 25_000_001)).toThrow(
      "Nominal melampaui aturan transfer",
    );
    expect(() => assertTransferLimit("CUSTOMER", 2500000000n)).not.toThrow();
    expect(() => assertTransferLimit("CUSTOMER", 2500000001n)).toThrow(
      "Batas nominal",
    );
  });
  it.each([
    [0, "NOT_POSITIVE"],
    [-1, "NOT_POSITIVE"],
    [0.5, "NOT_INTEGER"],
    ["100", "NOT_INTEGER"],
    [NaN, "NOT_INTEGER"],
    [Infinity, "NOT_INTEGER"],
  ])("menolak %p", (input, code) => {
    expect(validateAmount(input, 1000)).toEqual({ ok: false, code });
  });
  it("TELLER memiliki batas berbeda; role lain ditolak", () => {
    expect(() => checkLimit("TELLER", 100_000_000)).not.toThrow();
    expect(() => checkLimit("TELLER", 100_000_001)).toThrow();
    expect(() => checkLimit("ADMIN", 1)).toThrow("Role");
    expect(() => assertTransferLimit("ADMIN", 100n)).toThrow("Role");
    expect(() => checkLimit("CUSTOMER", 0)).toThrow();
    expect(() => assertTransferLimit("CUSTOMER", 0n)).toThrow();
    expect(() => assertTransferLimit("CUSTOMER", 1)).toThrow();
  });
});
describe("Repository diganti mock melalui dependency injection", () => {
  it("rekening terblokir tidak memberikan saldo", async () => {
    const repo = {
      findById: jest.fn().mockResolvedValue({ status: "DIBLOKIR" }),
    };
    await expect(createAccountService(repo).getBalance(7)).rejects.toThrow(
      "Rekening tidak aktif",
    );
    expect(repo.findById).toHaveBeenCalledWith(7);
  });
  it("not found dan rekening aktif", async () => {
    const repo = {
      findById: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ status: "AKTIF", balance: "15000.00" }),
    };
    const s = createAccountService(repo);
    await expect(s.getBalance(99)).rejects.toThrow("Data tidak ditemukan");
    await expect(s.getBalance(1)).resolves.toBe("15000.00");
  });
});
