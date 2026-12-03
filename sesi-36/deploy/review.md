# Review backend berbasis bukti

| Area | Bukti yang dapat dijalankan |
| --- | --- |
| Aturan uang | test/unit/limit.test.js: tepat batas, +1 Rupiah, +1 sen, tipe invalid |
| Auth dan ownership | Supertest tanpa token/role salah/owner lain; periksa 401/403 |
| Integritas transaksi | test/integration/api.test.js: saldo, mutasi, rollback key dan transaksi |
| Retry transfer | Dua request serentak key sama hanya membuat dua baris mutasi |
| Query | Input lewat ORM, raw report memakai bind; literal nominal hanya angka kanonis BigInt |
| Constraint | db/01-schema.sql, 04-users.sql, 05-idempotency.sql |
| Resource | close pool di afterAll, health timeout, SIGTERM drain |
| Secret | .gitignore/.dockerignore; variable names pada fail fast; audit tanpa password/token |
| Dependency | npm audit --omit=dev --audit-level=high; pin lockfile dan base image digest |
| Build | Docker test/runtime targets; user node; runtime tanpa Jest |
| Operasional | health 200/503, live terpisah, smoke read-only, runbook rollback |

Format temuan: file/baris, masalah, dampak, bukti request/test, usulan. Blocker untuk otorisasi/integritas data; major untuk correctness/reliability; minor untuk keterbacaan. Saran opsional diberi label.

Batas contoh: SQLite untuk demo, Oracle untuk proof DB asli; wallet hanya divalidasi format di test sampai credential cloud tersedia; rate-limit masih memory sehingga deployment tetap satu replica. Refresh-token/MFA, alerting terkelola dan distributed tracing tidak diaktifkan otomatis.
