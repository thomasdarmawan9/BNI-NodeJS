import assert from "node:assert/strict";
import { fixture, cents } from "../src/fixture.js";
const s = fixture();
assert.equal(s.transactions.length, 125);
assert.equal(
  s.accounts.reduce((n, a) => n + cents(a.balance), 0n),
  21800000000n,
);
for (const a of s.accounts) {
  const net = s.transactions
    .filter((t) => t.accountId === a.id)
    .reduce(
      (n, t) =>
        n +
        (["SETOR", "TRANSFER_MASUK"].includes(t.txnType) ? 1n : -1n) *
          cents(t.amount),
      0n,
    );
  assert.equal(net, cents(a.balance));
}
console.log("Fixture valid: seluruh mutasi merekonsiliasi saldo 15 rekening");
