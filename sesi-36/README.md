# Sesi 36 — CI/CD, Deployment dan Backend Review

Implementasi dari [PPT sesi 36, 50 slide](https://docs.google.com/presentation/d/1oigQts2ZZdbGPmvQui2bIxgsDbGMbl9Q5FBhnxvAWmE/edit). Melanjutkan API/testing/container sesi 35 dalam folder mandiri, dengan configuration fail fast, readiness/liveness, smoke test read-only, Railway IaC dan pipeline GitHub Actions.

## Mulai di VS Code

~~~sh
npm ci
npm run start:demo
~~~

Buka http://127.0.0.1:3036/docs/. Dari root: npm run start:36. F5 menyediakan Demo Offline, Oracle, dan Jest. Demo SQLite tidak membutuhkan database/Docker; akun publik sama dengan sesi 35: demo.rina/demo.dewi/demo.teller/demo.admin, password Demo-BNI-NodeJS!2026.

~~~sh
npm run lint
npm run test:coverage
npm run smoke:demo
npm run railway:check
~~~

smoke:demo menyalakan server sementara lalu berhenti. Test memeriksa health, docs, header, JWT, akses benar/salah tanpa menambah mutasi atau mengubah saldo. railway:check hanya mengevaluasi file IaC dengan SDK resmi secara lokal; tidak login atau mengubah layanan cloud.

Docker lokal: npm run docker:test, npm run docker:build, docker compose up -d --wait. Port host 3036 → container 3000. Compose Oracle tersedia dalam compose.oracle.yaml dengan urutan db healthy → init selesai → API. Panduan schema/core sama dengan sesi 35, memakai tabel user/key S36_* terpisah. Init tidak menghapus data lama.

## Pipeline yang benar-benar berjalan

Workflow berada di **.github/workflows pada root repository**, bukan pada folder sesi:

- Node.js checks: seluruh sesi di Windows/Linux, Node.js 24/26.
- Docker delivery: lint/audit dan unit berjalan paralel; integration/coverage menunggu keduanya; image dan Oracle Compose menunggu integration.
- Image job membangun target test secara eksplisit, membangun runtime bertag commit SHA, menjalankan Compose/health/smoke, membuktikan non-root dan runtime tanpa Jest, lalu SIGTERM harus selesai dengan exit 0.
- Oracle Compose job membuat database sementara, bootstrap, menjalankan smoke Oracle dan menguji idempotency concurrent/rollback.
- Manual production smoke memakai workflow_dispatch dan environment production. Isi variables/secrets target terlebih dahulu.

Permission minimum contents:read, timeout setiap job, action baru dikunci commit SHA, tidak memakai pull_request_target atau menyisipkan judul PR ke shell. Credential CI database dibuat acak sementara dan tidak dicetak. Artefak hanya coverage dan ID image; image tidak otomatis di-push ke registry.

Quality gate meliputi npm ci, ESLint, unit/integration, coverage, npm audit --audit-level=high dan build/smoke container. Coverage difokuskan pada domain/idempotency/resilience seperti sesi 35; jangan menafsirkan persentasenya sebagai seluruh aplikasi. Runtime audit mengabaikan devDependency bila ingin memeriksa paket yang ikut image saja.

Branch protection/reviewer dan environment approval perlu diaktifkan oleh pemilik repo di Settings. Workflow ini menyediakan status check, bukan klaim telah mengubah kebijakan repository. Untuk CI/D, review/approval tetap keputusan manusia.

## Oracle dan configuration

~~~sh
npm run env:init
# Isi DB_PASSWORD dan koneksi pada .env di VS Code.
npm run config:check
npm run db:setup -- --confirm=ALP_DEV
npm start
~~~

db:setup **menghapus data schema lab** pada tabel inti dan tabel user/key sesi ini; hanya untuk ALP_DEV/BNI_LAB yang boleh diganti. Jika core sudah siap, gunakan db:users untuk user/key saja. Runtime tidak melakukan sync, migration, reset, atau seed demo pada Oracle.

Mode Oracle mewajibkan DB_USER, DB_PASSWORD, DB_CONNECT_STRING dan JWT_SECRET sebelum HTTP listen. Pesan gagal hanya menyebut nama variable. PORT mengikuti environment platform; Docker listen 0.0.0.0. NODE_ENV=production, proses tanpa --watch, dependency runtime dipasang dengan --omit=dev.

Oracle Cloud Thin/mTLS didukung melalui DB_WALLET_PEM_BASE64 dan DB_WALLET_PASSWORD. Wallet didecode ke memory sebagai walletContent, bukan ditulis ke image. Base64 tetap secret. Format/config wallet diuji lokal; koneksi cloud memerlukan wallet dan endpoint Oracle yang sebenarnya. Tidak ada credential cloud di repository.

GET /health memeriksa query DB dengan deadline, memberi 200/up atau 503/down. GET /live tidak bergantung database. JSON log mencatat request ID tanpa token/password. SIGTERM menandai draining, menghentikan HTTP dan menutup pool dengan deadline. Tidak ada fitur monitoring/alerting cloud yang diam-diam diaktifkan.

## Railway

Konfigurasi dan langkah lengkap: deploy/railway.md. File .railway/railway.ts memakai SDK resmi dan partial ownership agar hanya mengelola service API ini. Source monorepo menunjuk /sesi-36, Dockerfile, /health, satu replica dan variable secret yang dipertahankan pada platform.

Dokumentasi Railway yang diperiksa untuk implementasi ini menyatakan config-as-code railway.json/toml sudah deprecated untuk service baru; karena itu contoh memakai IaC saat ini, bukan membuat konfigurasi legacy baru. Dashboard tetap dapat digunakan mengikuti langkah materi.

Pengunggahan kode ke GitHub tidak membuat deployment Railway. Untuk hosting nyata, pemilik perlu memilih project/environment, mengisi Oracle/JWT/CORS, meninjau plan, lalu menerapkan dan deploy. Tidak ada akun/domain/cloud database yang dibuat oleh pekerjaan ini.

Build once/deploy many: CI menguji image runtime yang sama selama job. Jika Railway membangun ulang dari source GitHub, itu build baru dengan lockfile/base digest yang sama; jangan menyebutnya artifact yang identik. Untuk promosi artifact yang identik, gunakan registry + immutable digest setelah registry/pipeline publish dikonfigurasi.

## Smoke produksi dan rollback

Dengan akun CUSTOMER uji berhak minimum dan satu rekening sintetis:

~~~powershell
$env:SMOKE_USERNAME="akun.uji"
$env:SMOKE_PASSWORD="ISI_DI_TERMINAL_LOKAL"
$env:SMOKE_ACCOUNT_ID="1"
npm run smoke -- https://domain-api-anda
~~~

Password contoh di atas adalah placeholder; gunakan secret store/terminal lokal, bukan commit. Script memeriksa DB Oracle up, /live, /docs, header, 401 tanpa token, login, /me CUSTOMER, baca rekening sendiri 200, akses daftar nasabah 403. Token/password tidak dicetak. Script tidak mengubah data bisnis; login/audit tetap dapat tercatat.

Error atau timeout membuat exit code bukan nol agar pipeline merah. Tidak memakai --demo pada produksi; flag tersebut hanya untuk pembuktian container SQLite.

Runbook rollback dan expand/contract ada di deploy/rollback.md. Review berbasis bukti, risiko dan prioritas ada di deploy/review.md. Rollback aplikasi tidak memulihkan data atau schema; db:setup bukan alat rollback.

## Pemetaan PPT

| Slide | Materi | Implementasi |
| --- | --- | --- |
| 6–18 | CI/CD, gates, needs, trigger, permissions, SHA | workflow Docker delivery dan Manual production smoke |
| 20–24 | Runtime build, config, secret, Oracle mTLS | Dockerfile, operations/config.js, oracle-options.js |
| 25–27 | Health/live, log, shutdown | operations/, test/unit/operations.test.js |
| 29–32 | Railway/monorepo/PORT/health | .railway/railway.ts, deploy/railway.md |
| 33–34 | Smoke read-only, exit code dan timeout | operations/smoke.js, scripts/smoke*.js |
| 35–39 | Rollback, strategy, OpenAPI JWT | deploy/rollback.md, openapi.yaml |
| 41–46 | Review arsitektur, security, operasi | deploy/review.md dan seluruh test |

Referensi resmi: [Actions security](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions), [Railway IaC](https://docs.railway.com/infrastructure-as-code), [healthcheck](https://docs.railway.com/deployments/healthchecks), [monorepo](https://docs.railway.com/deployments/monorepo).
