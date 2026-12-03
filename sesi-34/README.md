# Sesi 34 — JWT Authentication dan Secure API

Implementasi dari [PPT sesi 34: 50 slide](https://docs.google.com/presentation/d/1nIlCMRAL7a5lHEbGGW32kYk7jEzrYKE6vgUa7ERFfQw/edit). API Sequelize sesi 33 dilengkapi register/login, bcrypt, JWT, RBAC dan kepemilikan rekening. Folder mandiri dengan Node.js 24/26.

## VS Code tanpa Oracle

~~~sh
npm ci
npm run start:demo
~~~

Buka http://127.0.0.1:3034/docs/. Login lewat /auth/login, salin accessToken ke tombol Authorize, lalu coba endpoint. F5: Sesi 34 - Demo Offline. Dari folder utama: npm run start:34. requests.http juga tersedia untuk REST Client VS Code.

Demo menjalankan Sequelize SQLite nyata, dengan user dan data baru setiap start. Jika JWT_SECRET tidak ada, demo membuat kunci acak sementara di memory, tanpa mencetaknya. Token lama tidak berlaku setelah restart. Semua perubahan demo hilang saat proses berhenti.

Akun publik **khusus fixture demo/lab**:

| Username | Role | Link nasabah |
| --- | --- | --- |
| demo.admin | ADMIN | Tidak ada |
| demo.teller | TELLER | Tidak ada |
| demo.rina | CUSTOMER | Customer 1, rekening 1/2 |
| demo.dewi | CUSTOMER | Customer 2, rekening 3 |

Password masing-masing akun: **Demo-BNI-NodeJS!2026**. Hash memakai salt berbeda per user. Role CUSTOMER mengikuti penamaan pada matriks sesi 34; nasabah berarti CUSTOMER.

~~~json
{"username":"demo.rina","password":"Demo-BNI-NodeJS!2026"}
~~~

## Oracle asli

Gunakan Oracle latihan sesi 33 atau Compose dari folder sesi 31/33. Siapkan konfigurasi lokal:

~~~sh
npm run env:init
~~~

Perintah membuat .env dengan JWT secret acak 32 byte hanya bila file belum ada. Isi DB_PASSWORD di VS Code. .env diabaikan Git; .env.example hanya placeholder. Mode Oracle gagal start bila JWT_SECRET hilang/pendek/placeholder atau koneksi Oracle gagal.

Untuk schema lab baru yang datanya boleh diganti:

~~~sh
npm run db:setup -- --confirm=ALP_DEV
npm start
~~~

db:setup menghapus empat tabel inti Tabungan UMKM, seed produk lab dan tabel S34_USERS, lalu membuat data/user latihan. Gunakan hanya ALP_DEV/BNI_LAB; flag harus sama dengan DB_USER. DDL Oracle langsung commit. Jika empat tabel inti sudah siap dan ingin mempertahankannya, cukup npm run db:users -- --confirm=ALP_DEV untuk mereset user demo saja.

Reset user menghubungkan demo.rina/dewi ke nasabah 1/2. Jangan menjalankan seed akun demo pada database produksi. Dari root repo: npm run start:34:oracle. Tidak ada fallback ke SQLite ketika mode asli gagal.

## Alur autentikasi

POST /auth/register hanya menerima username/password. Role selalu CUSTOMER dan customerId awal null. Identitas nasabah tidak dapat ditautkan sendiri oleh client; ADMIN dapat menghubungkannya melalui PUT /api/users/:id sesudah verifikasi di luar contoh ini. Pendaftaran bukan pembukaan rekening bank.

Password minimal 15 karakter dan maksimal **72 byte UTF-8**, tanpa pemotongan diam-diam. bcrypt async cost 12 dipakai sesuai PPT. Login tetap menjalankan bcrypt.compare dengan dummy hash bila username tidak ada, dan memberi 401 INVALID_CREDENTIALS yang sama untuk username salah/password salah.

Token access berlaku 900 detik, HS256 dengan allowlist algoritme, issuer/audience account-api, sub ID user, role, iat, exp dan jti. Payload tidak memuat password/hash/NIK/nomor rekening/saldo. jwt.decode hanya digunakan pada test untuk memeriksa struktur; keputusan akses selalu melalui jwt.verify.

Middleware memeriksa signature, exp, nbf, issuer/audience serta claims wajib. Setelah valid, status user, role dan link nasabah dibaca dari database. Dengan demikian penonaktifan/perubahan role/link berlaku pada token yang sudah terbit. Token bukan enkripsi; jangan menyimpan informasi sensitif di dalamnya.

## Hak akses

| Operasi | ADMIN | TELLER | CUSTOMER |
| --- | --- | --- | --- |
| Daftar/detail/tambah/ubah nasabah | Ya | Ya | Tidak |
| Hapus nasabah | Ya | Tidak | Tidak |
| Detail rekening/mutasi | Ya | Ya | Milik sendiri |
| Rekening per nasabah | Ya | Ya | Milik sendiri |
| Transfer | Tidak | Ya | Sumber milik sendiri |
| Saldo cabang/cashflow | Ya | Tidak | Tidak |
| Daftar/ubah user | Ya | Tidak | Tidak |

Route publik hanya halaman panduan, health, OpenAPI/Swagger, register dan login. Seluruh /api melewati verifyToken sebelum handler; setiap route menyebut role yang diizinkan. Route baru tidak terbuka otomatis.

Ownership diperiksa pada detail, mutasi dan daftar rekening. Pada transfer, pemeriksaan dilakukan lagi setelah rekening sumber dikunci **di dalam transaksi**, sebelum status/saldo/debit diperiksa. Role dan customerId dari body ditolak. ADMIN dilarang mentransfer mengikuti pemisahan tugas pada PPT.

GET /api/me memperlihatkan identitas yang sedang berlaku. PUT /api/users/:id menerima role, customerId (number/null), isActive (0/1). Respons user tidak pernah berisi password/hash. Repositori user mempunyai default scope yang mengecualikan passwordHash; login memakai scope credentials secara eksplisit.

## Proteksi API dan batas contoh

Helmet mengatur security header; Express fingerprint dimatikan. CORS memakai allowlist CORS_ORIGINS. CORS adalah aturan browser, bukan pengganti autentikasi; request dari origin asing dapat diterima server tanpa header izin browser.

Body dibatasi 32 KB, pagination maksimal 50, Zod menolak field asing dan filter tidak valid. Login dibatasi lima kegagalan per 15 menit per IP dan per username, skipSuccessfulRequests:true, header draft-8. Register juga dibatasi untuk membatasi kerja bcrypt. Percobaan keenam memberi 429. trust proxy tetap false, sehingga X-Forwarded-For tidak dipercaya secara default.

Audit mencatat request ID, waktu, metode/path, status, user/role, kegagalan login dan penolakan akses. Password, hash, JWT dan secret tidak dicatat. Error internal hanya memberi pesan generik/request ID kepada client.

Contoh ini tidak menerapkan refresh endpoint, denylist logout, rotasi kunci, MFA atau pemeriksaan password terhadap daftar kebocoran. Access token berakhir dalam 15 menit; akun nonaktif langsung ditolak karena lookup database. TLS dipasang pada reverse proxy/hosting saat deployment. Untuk beberapa instance, limiter memory perlu store bersama. Semua ini dicatat sebagai batas contoh pembelajaran, bukan klaim sistem bank siap produksi.

## Pengujian

~~~sh
npm test
npm run demo
~~~

Test mencakup salt/cost bcrypt, batas password Unicode, register tanpa privilege escalation, login generik, algoritme none/signature palsu/expiry/nbf/iss/aud/claims, RBAC tiga role, kepemilikan lintas nasabah, transfer terlarang tanpa perubahan saldo/mutasi, user nonaktif/token lama, CORS/header/body limit, rate limit dan audit tanpa secret.

Dengan Oracle dan seed user siap:

~~~sh
npm run test:oracle
~~~

Script uji boleh membuat secret acak sementara bila JWT_SECRET tidak tersedia; server utama tetap mewajibkan secret untuk mode Oracle. Pengujian berjalan pada schema latihan dan menghapus user/nasabah miliknya, tetapi transfer uji tetap meninggalkan mutasi. SQLite tidak membuktikan row lock Oracle; workflow integrasi Oracle menjalankan skenario yang sama pada database asli.

## Pemetaan PPT

| Slide | Pembahasan | File / bukti |
| --- | --- | --- |
| 6–8 | Authentication, authorization, deny by default | app.js, auth/middleware.js |
| 9–16 | bcrypt async cost 12, 72 byte, register/login | auth/password.js, validation.js, service.js |
| 18–24 | Struktur, secret, claims, sign | auth/config.js, token.js, scripts/init-env.js |
| 25–31 | Umur token, verify, ancaman, revocation | token.js, lookup user pada authenticated(), batas contoh |
| 33–40 | verifyToken, RBAC dan ownership | app.js, auth/middleware.js, hook authorize transfer |
| 42–46 | Allowlist input, Helmet, CORS, limiter, audit | app.js, test/scenarios-security.js |
| 48 | Integrasi seluruh kontrol | npm test dan test:oracle |

Referensi resmi: [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken), [bcrypt](https://github.com/kelektiv/node.bcrypt.js), [express-rate-limit](https://express-rate-limit.mintlify.app/reference/configuration), [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
