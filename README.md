# BNI NodeJS — Sesi 25–36

Kode praktik BNI ODP IT Developer 2026. Setiap sesi mempunyai folder, contoh, data latihan, dan panduan sendiri agar dapat dipelajari serta dijalankan secara terpisah.

Sumber materi: [folder PPT Google Drive](https://drive.google.com/drive/folders/1Z6-07vcfyeXSMbtfMEkhjzzi99oCWM91). Repositori ini berisi implementasi latihan; file PPT asli tidak disalin ke repo.

## Mulai di VS Code

1. Buka folder proyek ini melalui **File → Open Folder**.
2. Pastikan Node.js **24 atau lebih baru** tersedia: `node --version`.
3. Buka **Terminal → New Terminal**. Pasang dependency sesi 27–36 sekali setelah clone, lalu jalankan sesi yang diinginkan.

```sh
npm run setup

# Simulasi transfer + EventEmitter, selesai otomatis
npm run start:25

# HTTP server, tetap berjalan sampai Ctrl+C
npm run start:26

# Express Routing dan EJS, http://127.0.0.1:3027
npm run start:27

# Express Middleware dan form, http://127.0.0.1:3028
npm run start:28

# REST, MVC, OpenAPI dan GraphQL, http://127.0.0.1:3029
npm run start:29

# Demo offline materi Oracle, http://127.0.0.1:3030
npm run start:30

# Direct SQL, Swagger, CRUD dan transfer, http://127.0.0.1:3031/docs
npm run start:31

# Sequelize, relasi dan transaksi, http://127.0.0.1:3032
npm run start:32

# SQL vs Sequelize, http://127.0.0.1:3033/docs
npm run start:33

# JWT dan hak akses, http://127.0.0.1:3034/docs
npm run start:34

# Jest/Supertest dan Docker, http://127.0.0.1:3035/docs
npm run start:35

# CI/CD, health dan smoke, http://127.0.0.1:3036/docs
npm run start:36
```

Jalankan setiap server di terminal terpisah, atau hentikan dengan **Ctrl+C** sebelum mengganti sesi. Port HTTP: 26 → 3000, 27 → 3027, 28 → 3028, 29 → 3029, 30 → 3030, 31 → 3031, 32 → 3032, 33 → 3033, 34 → 3034, 35 → 3035, 36 → 3036. Panduan endpoint ada di README setiap sesi. `start:30` sengaja menjalankan **demo offline**. Jika Oracle dan `.env` sudah siap, gunakan `npm run start:30:oracle` untuk koneksi asli.

Alternatif: setelah setup, buka **Run and Debug**, pilih sesi 25–36, lalu tekan **F5**. Sesi 30–34 menyediakan pilihan demo offline dan Oracle. Sesi 33 juga menyediakan pilihan SQL/ORM. Folder sesi 27–36 juga mempunyai konfigurasi F5 sendiri bila dibuka langsung sebagai workspace.

Sesi 25–26 memakai module bawaan Node.js. Sesi 27–36 memakai package sesuai topiknya (Express, EJS, Helmet, GraphQL, node-oracledb) yang dikunci lewat lockfile; `npm run setup` memasang semuanya. Setelah pemasangan, seluruh demo dan test standar berjalan lokal tanpa database atau API key. Mode Oracle asli sesi 30 memerlukan database dan `.env`; tersedia panduan serta Compose opsional di [README sesi 30](sesi-30/README.md). Tidak ada password database yang disimpan di repo.

Sesi 31 dan 32 menyediakan demo offline melalui start:31/start:32, dan mode Oracle melalui start:31:oracle/start:32:oracle. Sesi 32 memakai SQLite native sehingga setup sesi ini mengizinkan install script. Mode Oracle mengikuti panduan schema pada README sesi: reset sesi 31 menggantikan tabel latihan sesi 30, sedangkan sesi 32 memakai tabel S32_* terpisah.

Sesi 33/34 juga mempunyai demo offline dan mode Oracle. Sesi 33 membandingkan kontrak SQL/Sequelize; sesi 34 menambahkan login, bcrypt, JWT serta hak ADMIN/TELLER/CUSTOMER. Cara login dan akun publik khusus demo ada di README sesi 34.

Sesi 35/36 dapat dijalankan tanpa Docker melalui demo SQLite. Docker delivery di GitHub menguji image/container dan Oracle Compose; konfigurasi/panduan Railway ada di sesi 36. Pengunggahan repo tidak otomatis membuat hosting Railway.

## Demo dan pengujian

```sh
# Jalankan seluruh contoh sesi 25–36; server sementara berhenti sendiri
npm run demo

# Seluruh pengujian perilaku
npm test

# Periksa sintaks semua file JavaScript
npm run check
```

Demo sesi 26 membuat hasil latihan di `sesi-26/output/`. Server utamanya menyimpan data di `sesi-26/data/`. Keduanya dikecualikan dari Git bersama `.env`.

## Daftar sesi

| Sesi | Materi PPT | Implementasi |
| --- | --- | --- |
| 25 | Node.js Runtime, Modules & Events | [Kode dan analisis](sesi-25/README.md) — tersedia |
| 26 | Node.js File System, Streams & HTTP | [Kode dan analisis](sesi-26/README.md) — tersedia |
| 27 | Express.js Fundamentals & Routing | [Kode dan analisis](sesi-27/README.md) — tersedia |
| 28 | Express Middleware & Request Handling | [Kode dan analisis](sesi-28/README.md) — tersedia |
| 29 | REST API & MVC Architecture | [Kode, OpenAPI dan analisis](sesi-29/README.md) — tersedia |
| 30 | Oracle Database Integration with Node.js | [Demo offline, Oracle Thin dan analisis](sesi-30/README.md) — tersedia |
| 31 | Oracle REST API with Express & Direct SQL | [Direct SQL, Swagger, Bruno, transfer dan lab](sesi-31/README.md) — tersedia |
| 32 | Sequelize ORM & Data Relations | [Model, relasi, SQLite offline dan Oracle](sesi-32/README.md) — tersedia |
| 33 | Oracle REST API with Sequelize ORM | [SQL vs ORM, kontrak, Bruno dan ALP](sesi-33/README.md) — tersedia |
| 34 | JWT Authentication & Secure API | [bcrypt, JWT, RBAC dan ownership](sesi-34/README.md) — tersedia |
| 35 | Docker Containerization & API Testing | [Jest, Supertest, idempotency dan Docker](sesi-35/README.md) — tersedia |
| 36 | CI-CD, Deployment & Backend Review | [Pipeline, Railway, health/smoke dan review](sesi-36/README.md) — tersedia |

Seluruh folder sesi 25–36 sudah tersedia. Judul mengikuti daftar file pada Drive. Materi yang telah dianalisis: **62 slide sesi 25**, **55 slide sesi 26**, **54 slide sesi 27**, **50 slide sesi 28**, **50 slide sesi 29**, **44 slide sesi 30**, **44 slide sesi 31**, **56 slide sesi 32**, **43 slide sesi 33**, **50 slide sesi 34**, **53 slide sesi 35**, dan **50 slide sesi 36**.

## Penyesuaian terhadap PPT

PPT menyebut Node.js 26 LTS pada prasyarat, sedangkan contoh `engines` sesi 25 memakai `>=24`. Kode memakai API yang tersedia mulai Node.js 24 dan telah dijalankan lokal di **Windows pada Node.js v24.21.0 dan v26.14.0**; perintah npm diuji dengan npm 11.19.0. Kedua versi juga dicantumkan pada matriks CI Windows/Linux; status kelulusannya dilihat dari hasil Actions, bukan diasumsikan dari tes lokal.

Potongan PPT dilengkapi dengan import, konfigurasi, fixture, pemanggilan fungsi, penanganan error, dan cleanup agar bisa dijalankan. `validateAmount`, formatter Rupiah, kode penolakan, pola event, route `/logs`, format error, serta pipeline total mutasi mengikuti konsep PPT. Pemetaan nomor slide, file, perintah, dan hasil tersedia di README setiap sesi.

Semua rekening dan transaksi adalah data latihan. Sesi 29 mengubah saldo dummy di memory dan memperagakan ETag/idempotency; identitasnya adalah token demo publik. Sesi 30 memisahkan fixture offline dari koneksi Oracle asli, dan seed SQL-nya merupakan rekonstruksi deterministik dengan angka acuan PPT. Lihat batas penggunaan pada README masing-masing. Transaksi finansial nyata memerlukan database transaction, kontrol akses, dan infrastruktur audit yang sesuai.

Pengujian standar dijalankan pada Windows/Linux dengan Node.js 24/26. Workflow **Oracle integration** menyiapkan database sementara BNI_LAB untuk memeriksa Thin driver, SQL, precision NUMBER, commit/rollback dan lab ALP terhadap Oracle asli. Pengujian lokal offline tidak diklaim sebagai bukti koneksi ke Oracle milik pengguna.

## Pengembangan materi

Setiap folder sesi 25–36 dilengkapi `package.json` dan README. Gunakan prefix branch `feat/`, `fix/`, atau `docs/` sesuai perubahan. Tambahkan setup dependency bila diperlukan, pengujian sesi baru, dan perbarui daftar sesi di atas.
