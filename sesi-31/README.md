# Sesi 31 — Oracle REST API dengan Express dan SQL langsung

Implementasi dari [PPT sesi 31, 44 slide](https://docs.google.com/presentation/d/1l6aLloeU1E67lJ59MJ_bILakGxBBkWlF2my7a74-Xkg/edit). Folder ini mandiri; tidak mengimpor kode sesi lain. Node.js 24/26, Express 5, Zod 4, node-oracledb Thin, Swagger UI, dan Bruno CLI 4.3.0 dikunci lewat package-lock.json.

## Jalankan di VS Code tanpa Oracle

Buka folder ini atau folder utama repo, kemudian gunakan terminal:

~~~sh
npm ci --ignore-scripts
npm run start:demo
~~~

Buka http://127.0.0.1:3031/docs untuk mencoba API. F5: pilih **Sesi 31 - Demo Offline**. Dari folder utama: npm run start:31.

Mode memory menjalankan kontrak dan aturan yang sama dengan fixture lokal. Perubahan hilang ketika server berhenti. Mode ini tidak menjalankan SQL dan tidak membuktikan row lock Oracle.

## Oracle asli

~~~powershell
Copy-Item .env.example .env
# Isi password lab pada .env di VS Code.
~~~

Jika Oracle dari sesi 30 sudah berjalan, pakai DB_USER dan koneksi yang sama. Bila belum ada database, setelah Docker Desktop siap:

~~~sh
docker compose --env-file .env up -d --wait
~~~

Hanya jalankan satu container Oracle pada port 1521. Kredensial lab di .env tidak masuk Git. Schema disiapkan secara eksplisit:

~~~sh
npm run db:reset -- --confirm=ALP_DEV
npm run db:lab -- --confirm=ALP_DEV
npm start
~~~

**db:reset menghapus empat tabel BRANCHES, CUSTOMERS, ACCOUNTS, TRANSACTIONS dan sequence transfer di schema lab.** Strukturnya menggantikan versi latihan sesi 30. db:lab menghapus MKT_PRODUCTS/MKT_SELLERS dan membuat seed lab kembali. DDL Oracle langsung commit. Script hanya menerima user ALP_DEV/BNI_LAB dan flag konfirmasi yang sama. Gunakan schema latihan yang datanya boleh diganti.

Mode asli membuka pool dan menguji koneksi sebelum HTTP listen; kegagalan tidak beralih ke memory. Ctrl+C menutup HTTP dan pool. F5 Oracle atau npm run start:31:oracle dari root memakai mode ini. Untuk kembali ke praktik sesi 30, jalankan reset sesi 30 sesuai panduannya.

## Kontrak

API memakai prefix /api. Daftar memakai { data, page, pageSize, total }; uang adalah string dua desimal; waktu respons +07:00. Error berbentuk { error: { code, message, details? } }. Belum ada autentikasi pada materi sesi ini.

| Method | Endpoint | Pembahasan |
| --- | --- | --- |
| GET | /api/branches | Cabang |
| GET | /api/customers | page, pageSize (maks. 50), q, segment |
| GET | /api/customers/:id | Detail |
| POST | /api/customers | CIF dibuat server dari ID |
| PUT | /api/customers/:id | Ganti fullName, email, phone, segment, branchId |
| DELETE | /api/customers/:id | 204; nasabah dengan rekening ditolak 409 |
| GET | /api/customers/:id/accounts | Rekening nasabah |
| GET | /api/accounts/:id | Detail rekening |
| GET | /api/accounts/:id/transactions | Pagination, from/to (inklusif, tanggal Jakarta), category |
| POST | /api/transfers | Transfer atomik |
| GET | /api/reports/branch-balances | Agregasi saldo |
| GET | /api/reports/cashflow | totalIn/totalOut, from/to |

Contoh transfer (REST Client VS Code opsional: requests.http):

~~~json
{"fromAccountId":1,"toAccountId":2,"amount":"250000.00","description":"Latihan PPT"}
~~~

Transfer mengunci dua rekening menurut account_id, memeriksa status, melakukan debit bersyarat, kredit, dan dua mutasi dalam **satu koneksi**. Semua statement transaksi autoCommit:false; helper commit sekali atau rollback. Tidak ada parameter HTTP untuk menyuntikkan kegagalan. Hook pengujian hanya dipanggil langsung dari test.

SQL CRUD menulis autoCommit:true secara eksplisit. INSERT nasabah memakai PL/SQL RETURNING bind OUT, CIF sementara unik per request dan CIF final berdasarkan ID. Filter nilainya dibind; COUNT dan daftar memakai kondisi sama; ORDER BY PK mendahului OFFSET/FETCH. Perhitungan saldo Oracle berlangsung di database; demo memakai BigInt satuan sen.

## Data dan penyesuaian sumber

Seed direkonstruksi karena file seed/YAML internal tidak tersedia sebagai artefak sumber. Kode serta openapi.yaml di sini merupakan implementasi sendiri; bukan klaim salinan kontrak sesi 29 atau koleksi internal 68 assertion. PPT asli tidak disalin.

Acuan yang dipertahankan: 3 cabang, 12 nasabah (6 UMKM), 15 rekening, 125 mutasi, saldo total **218000000.00**. Nasabah 1 Rina Contoh; rekening 1/2: **14550000.00/15050000.00**. Transfer 250000.00 menghasilkan **14300000.00/15300000.00**. Rekening 11 diblokir. Page 2 ukuran 2 q=contoh segment=UMKM: Dewi Contoh, Maya Contoh, total 6. Mutasi rekening 1 selama Maret: ref 000096/000104/000110/000112. Riwayat lain adalah data simulasi.

## Pengujian

~~~sh
npm test
npm run demo
npm run data:build
npm run test:bruno
npm run cek:lab
~~~

Bruno menjalankan **26 request inti + 6 request lab, masing-masing dua putaran**. Koleksi membuat email/SKU unik dan menghapus record uji sendiri. Transfer yang berhasil menambah mutasi dan mengubah saldo. Untuk membuka manual di Bruno: Open Collection → folder bruno → environment local → Run Core/Lab dua kali.

Setelah Oracle dan kedua seed siap:

~~~sh
npm run test:oracle
npm run test:bruno:oracle
npm run cek:lab:oracle
~~~

Pengujian Oracle benar-benar memeriksa SQL, pemetaan constraint, rollback setelah debit/insert mutasi, transfer berlawanan bersamaan dan dua debit yang berebut saldo. Jalankan hanya pada database latihan: transfer uji meninggalkan riwayat mutasi dan sedikit menggeser saldo antar rekening. Angka contoh awal memerlukan reset seed.

Lab marketplace menyediakan GET daftar/detail, POST, DELETE di /api/lab/products. Checker menguji pagination dua halaman berbeda, detail 200/400/404, validasi, unique SKU, filter dan payload injection, serta penghapusan record miliknya sendiri: 80 poin otomatis. 20 poin manual: keterbacaan implementasi dan menjalankan enam request Bruno lab dua kali. Konfigurasi/rubrik ada di challenge/lab-tim.json.

## Pemetaan PPT ke kode

| Slide | Materi | File / bukti |
| --- | --- | --- |
| 5–12 | Pool, lapisan API, 12 endpoint, Swagger | src/runtime.js, app.js, services.js, openapi.yaml |
| 16–17 | Pagination, RETURNING, autoCommit | src/repositories/oracle.js |
| 18–20 | Error Oracle ke HTTP + field constraint | src/errors.js, db/01-schema.sql |
| 23–24 | Filter mutasi dengan bind | repository transactions(), test/scenarios.js |
| 26–33 | Transfer, lock, debit kondisional, rollback | repository transfer(), src/oracle.js, test/scenarios.js |
| 34–37 | Bruno dua kali dan skenario HTTP | bruno/Core, scripts/run-bruno.js, requests.http |
| 38–40 | CRUD ALP marketplace, rubrik | bruno/Lab, challenge/cek-lab.mjs, db/03-lab.sql |

Referensi: [SQL execution](https://node-oracledb.readthedocs.io/en/latest/user_guide/sql_execution.html), [bind](https://node-oracledb.readthedocs.io/en/latest/user_guide/bind.html), [transactions](https://node-oracledb.readthedocs.io/en/latest/user_guide/txn_management.html), [Bruno CLI](https://docs.usebruno.com/bru-cli/overview).
