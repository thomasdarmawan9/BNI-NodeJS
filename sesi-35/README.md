# Sesi 35 — Docker Containerization dan API Testing

Implementasi dari [PPT sesi 35, 53 slide](https://docs.google.com/presentation/d/1Z6aAU_N5KrOJ4AbrOoOQks9CIvzLT4YKAI-lmN8a-Hw/edit). API JWT sesi 34 dilanjutkan dengan Jest/Supertest, batas transfer, idempotency, komunikasi antar-service, dan container Docker. Folder ini mandiri.

## Mulai di VS Code

Node.js 24/26:

~~~sh
npm ci
npm run start:demo
~~~

Buka http://127.0.0.1:3035/docs/. Dari root repo gunakan npm run start:35. F5: Demo Offline atau Oracle. Demo memakai Sequelize SQLite sungguhan; tidak membutuhkan Oracle/Docker. Data hilang saat proses berhenti.

Akun publik khusus latihan: demo.rina (CUSTOMER), demo.dewi (CUSTOMER lain), demo.teller (TELLER), demo.admin (ADMIN). Password: Demo-BNI-NodeJS!2026. Login melalui /auth/login, lalu Authorize di Swagger. Rina memiliki rekening 1/2. ADMIN tidak boleh transfer, mengikuti matriks sesi 34.

## Jest dan Supertest

~~~sh
npm run test:unit
npm run test:integration
npm run test:coverage
npm run lint
npm run demo:services
~~~

Jest 30 menjalankan ES Modules dengan --experimental-vm-modules, transform kosong, unit/integration project dan --runInBand. Supertest memakai Express app tanpa port tetap. SQLite dibuka di beforeAll dan ditutup di afterAll. Tidak memakai --forceExit.

Unit test memperagakan boundary tepat limit dan +1, it.each untuk input invalid, Promise matcher, dependency injection dan jest.fn. Supertest memeriksa 201/400/401/403/404/409, JWT, ownership, header, readiness, retry concurrent, saldo/mutasi dan rollback.

Coverage gate: statements/lines 85%, branches 80%, functions 90%. Cakupannya secara eksplisit src/domain, src/idempotency/service.js, dan src/resilience/client.js; bukan klaim coverage seluruh kode warisan sesi 34. Laporan ada di coverage/lcov-report atau lcov.info/json-summary sesuai reporter. CI menyimpan hasil coverage sebagai artefak.

## Transfer dan retry

Batas **per transaksi**: CUSTOMER Rp25 juta, TELLER Rp100 juta; perbandingan hingga sen memakai BigInt. API tetap menerima amount string dua desimal, sesuai sesi sebelumnya. validateAmount/checkLimit memperagakan aturan integer Rupiah pada slide 20–21; assertTransferLimit dipakai API untuk satuan sen.

~~~http
POST /api/transfers
Authorization: Bearer <token>
Idempotency-Key: latihan-001
Content-Type: application/json

{"fromAccountId":1,"toAccountId":2,"amount":"100.25"}
~~~

Key yang sama per user + body sama mengembalikan receipt yang sama tanpa transfer kedua. Body berbeda dengan key sama memberi 409 IDEMPOTENCY_CONFLICT. Key hanya berisi huruf/angka/titik/underscore/tanda minus/titik dua, maksimum 100 karakter.

Key opsional untuk kompatibilitas kontrak lama; client yang akan mengulang request harus mengirim key. Jangan membuat key baru setelah timeout karena hasil transfer pertama mungkin sudah commit. Record key, perubahan saldo dan dua mutasi di-commit dalam **satu transaksi database**. Kegagalan membatalkan semuanya. Key disimpan persisten di Oracle; cleanup/retention perlu kebijakan bisnis, bukan dihapus saat retry. Demo SQLite memakai antrean satu koneksi, bukan bukti row lock Oracle.

## Docker

Docker Desktop/Engine dengan Linux containers diperlukan untuk bagian ini:

~~~sh
npm run docker:test
npm run docker:build
docker compose up -d --wait
docker compose logs -f api
~~~

Buka port 3035 yang dipetakan ke port container 3000. Hentikan dengan docker compose stop; docker compose down menghapus container demo. Demo tidak memakai volume database.

Dockerfile memiliki stage deps, test, production-deps dan runtime. Jalankan --target test secara eksplisit: BuildKit tidak otomatis menjalankan stage test saat target runtime dipilih. Runtime tanpa Jest/ESLint, USER node, exec-form CMD, healthcheck dan image Node 26.14.0 yang dikunci digest.

PPT menggunakan Alpine sebagai contoh; implementasi memilih Debian trixie-slim agar kebutuhan glibc binary native sqlite3 6 dan bcrypt terpenuhi; build pada bookworm menemukan ketidakcocokan GLIBC_2.38. Base digest harus diperbarui terencana setelah audit dan pengujian.

Compose demo memakai init:true, memory/CPU limit, read-only root filesystem, /tmp sementara, cap_drop dan no-new-privileges. Server container listen 0.0.0.0. .env/wallet/private key dikecualikan build context. Secret hanya diberikan pada runtime.

## Oracle asli dan Compose lab

Untuk Oracle yang sudah ada, isi .env lokal, lalu siapkan tabel/user lab sesuai kebutuhan:

~~~sh
npm run env:init
npm run db:setup -- --confirm=ALP_DEV
npm start
~~~

db:setup mengganti empat tabel inti, produk lab dan tabel S35_USERS/S35_TRANSFER_REQUESTS. **Hanya schema latihan yang boleh direset**, ALP_DEV/BNI_LAB, dengan flag yang sama. Jika core sesi 34 sudah tersedia, db:users mereset user/key sesi 35 saja.

Alternatif Oracle baru dalam satu jaringan Compose:

1. Jalankan env:init, isi DB_PASSWORD lokal; JWT_SECRET sudah dibuat acak.
2. Jalankan perintah berikut:

~~~sh
docker compose --env-file .env -f compose.oracle.yaml up -d --build --wait --wait-timeout 420
~~~

Oracle memakai nama service db, bukan localhost; port database tidak dipublikasikan ke host. API menunggu db healthy dan init selesai. Init membuat schema/seed hanya bila semua tabel lab belum ada; schema lengkap dipertahankan, schema parsial ditolak tanpa DROP. Seed akun publik memerlukan flag LAB_ALLOW_DEMO_USERS=true yang hanya dipasang service init lab.

Volume oracle_lab menyimpan data. Hentikan tanpa membuang data dengan docker compose --env-file .env -f compose.oracle.yaml stop. Jangan menambahkan --volumes bila ingin mempertahankan data.

~~~sh
npm run test:oracle
~~~

Test Oracle memeriksa dua request concurrent dengan key sama, saldo/mutasi, rollback key dan readiness. Hanya jalankan pada schema sintetis; transfer uji meninggalkan mutasi. Sesi 35/36 diuji pula dalam Docker Compose + Oracle asli di workflow Docker delivery.

## Arsitektur dan operasi

Contoh ini merupakan modular monolith. Pemisahan Identity/Customer/Account dijelaskan dalam docs/arsitektur.md; debit, kredit dan mutasi tetap satu database transaction pada Account boundary. Tidak mengklaim membangun tiga microservice production.

demo:services benar-benar menjalankan server HTTP lokal: GET mengalami 503 dua kali, memakai timeout, retry terbatas/backoff+jitter dan correlation ID, lalu berhasil. Circuit breaker diuji saat open/half-open/pulih. Client tidak menyediakan auto-retry POST transfer.

GET /live hanya mengecek proses. GET /health menjalankan SELECT pada database dan memberi 200/up atau 503/down tanpa detail koneksi; saat draining memberi 503. SIGTERM menghentikan HTTP, menunggu request/pool dan mencetak shutdown_complete. Deadline memaksa exit gagal bila drain tidak selesai.

## Pemetaan PPT

| Slide | Materi | Kode / bukti |
| --- | --- | --- |
| 6–13 | Boundary, HTTP, timeout/retry/circuit, consistency | docs/arsitektur.md, src/resilience, examples/service-call.js |
| 17–23 | Jest ESM, matchers, parameterized, mock/DI | jest.config.js, test/unit |
| 24–29 | Supertest, database integration, coverage | test/integration, test:coverage |
| 35–39 | Dockerfile, layers, multi-stage, context | Dockerfile, .dockerignore |
| 40–44 | Port, networking, health, shutdown | compose.yaml, operations/, scripts/healthcheck.js |
| 46–49 | Compose dependency, image/runtime security | compose.oracle.yaml, .github/workflows/delivery.yml di root |

Referensi resmi: [Jest ESM](https://jestjs.io/docs/ecmascript-modules), [Supertest](https://github.com/ladjs/supertest), [Docker multi-stage](https://docs.docker.com/build/building/multi-stage/).
