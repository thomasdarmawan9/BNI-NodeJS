# Sesi 33 — Oracle REST API dengan Sequelize ORM

Implementasi dari [PPT sesi 33: 43 slide](https://docs.google.com/presentation/d/1eJG6AUZSBA3_ik35rph0k_sozeaRpccgHoXe_qITVW8/edit). Dua repository mempertahankan kontrak API sesi 31; folder ini mandiri, tanpa import ke sesi lain.

## VS Code tanpa Oracle

~~~sh
npm ci
npm run start:demo
~~~

Buka http://127.0.0.1:3033/docs. F5 menyediakan Demo Offline, Oracle ORM dan Oracle SQL. Dari root repo: npm run start:33.

Demo default menjalankan **Sequelize + SQLite :memory:** dengan seed sesi 31, bukan mock ORM. Perubahan hilang saat proses berhenti. SQL native hanya berjalan pada Oracle; baseline offline lapisan SQL adalah implementasi memory sesi 31. Hasil offline tidak membuktikan eksekusi Oracle.

## Oracle dan dua server

Gunakan Oracle latihan dari sesi 30/31. Jika belum tersedia, Compose di folder ini dapat dipakai setelah .env diisi. Jangan menjalankan dua container di port 1521 bersamaan.

~~~powershell
Copy-Item .env.example .env
# Isi DB_PASSWORD di VS Code, jangan commit .env.
~~~

~~~sh
# Hanya pada schema latihan yang boleh diganti:
npm run db:reset -- --confirm=ALP_DEV
npm run db:lab -- --confirm=ALP_DEV

# Terminal pertama, SQL native di 3133:
npm run dev:sql

# Terminal kedua, Sequelize Oracle di 3033:
npm run dev:orm
~~~

db:reset menghapus BRANCHES/CUSTOMERS/ACCOUNTS/TRANSACTIONS dan sequence transfer. db:lab menghapus MKT_PRODUCTS/MKT_SELLERS lalu membuat seed kembali. DDL Oracle langsung commit. User yang diizinkan hanya ALP_DEV/BNI_LAB dan flag konfirmasi harus sama.

DATA_LAYER=sql/orm dipilih sekali lewat src/repositories/index.js. Hanya satu lapisan driver dibuka per proses agar fetchAsString milik SQL tidak menimpa fetchTypeHandler ORM. File env/sql.env dan env/orm.env menimpa PORT/DATA_LAYER setelah .env, sesuai pola PPT. Start default npm start memakai pilihan .env.

Port 3033/3133 menggantikan 3000/3001 PPT agar tidak bentrok dengan sesi sebelumnya. Bruno environment local menunjuk SQL; local-orm menunjuk ORM. File request Core dan Lab identik dengan sesi 31.

## Kontrak dan implementasi

Ke-12 operasi inti tetap memakai prefix /api: branches; daftar/detail/create/update/delete customers; rekening nasabah; detail rekening; mutasi terfilter; transfers; branch-balances dan cashflow. Rincian lengkap ada di openapi.yaml dan Swagger. Layer route, validasi Zod, service, serta DTO tetap sama.

Customer memakai findAndCountAll, include Branch, distinct count, pagination dan order ID. Input nama dicocokkan dengan LOWER/INSTR sehingga wildcard dari klien tidak mengubah arti filter; nilai tetap di-escape oleh Sequelize. Kontrak pencarian mengikuti baseline repo sesi 31: q mencari nama, segment membatasi kategori. Unique key model memakai nama constraint database agar email duplikat tetap menghasilkan 409 DUPLICATE dengan details.field=email.

Transfer ORM memakai managed transaction dan lock ID terurut. Saldo dibandingkan menggunakan BigInt sen di bawah lock, lalu decrement/increment di database dan dua INSERT mutasi dengan transaction:t. Nominal yang disisipkan sebagai literal sudah diubah ke angka kanonis oleh formatter BigInt; teks bebas klien tidak masuk literal. Tidak ada float JavaScript untuk perbandingan/operasi saldo Oracle. Hook failure hanya untuk test langsung, tidak tersedia melalui HTTP.

SUM laporan di-CAST ke NUMBER(17,2) agar hasil Oracle tetap string. Laporan memakai sequelize.query + bind. Contoh ROLLUP khusus Oracle:

~~~sh
npm run report:oracle
~~~

**Penyesuaian zona waktu:** PPT memakai TIMESTAMP tanpa zona berisi jam WIB. Repo sesi 31 sudah memakai TIMESTAMP WITH TIME ZONE, maka implementasi ini mempertahankan schema tersebut. Batas tanggal diubah menjadi instant tengah malam +07:00 dan mapper mengonversi instant ke WIB; tidak sekadar menambahkan +07:00 pada waktu UTC. TZ=UTC tetap disediakan untuk konsistensi proses.

Seed direkonstruksi dari materi dan fixture sesi 31: 3 cabang, 12 nasabah, 15 rekening, 125 mutasi, total saldo 218000000.00. File PPT, seed dan YAML internal pelatihan tidak disalin. Kontrak OpenAPI proyek ini tetap kontrak yang telah dibuat pada sesi 31.

## Perbandingan dan pengujian

~~~sh
npm test
npm run demo
npm run compare
npm run test:bruno
npm run test:alp
npm run cek:lab
~~~

compare memulai dua proses terpisah. Sebelas endpoint baca dibandingkan tanpa normalisasi; 22 skenario mencakup CRUD, 400/404/409 dan transfer. Pada record yang baru dibuat, hanya ID/CIF/waktu serta ref/waktu transfer yang dinormalisasi karena memang dihasilkan server. Script menghitung jumlah baris source aktual dan tidak mengasumsikan angka screenshot PPT.

Bruno menjalankan 26 request inti dan 6 lab produk, masing-masing dua kali. Koleksi menghasilkan email/SKU unik dan menghapus record miliknya. Uji transfer meninggalkan mutasi pada Oracle, sehingga jalankan pada schema latihan.

Dengan Oracle siap:

~~~sh
npm run test:oracle
npm run compare:oracle
npm run test:bruno:oracle
npm run cek:lab:oracle
~~~

compare:oracle memakai kedua lapisan terhadap Oracle asli dan mengembalikan nominal transfer ke pengirim setelah setiap worker. ID/sequence tetap maju dan mutasi uji tetap tercatat. Reset seed dahulu jika ingin kondisi awal persis.

## Lab porting ALP

Tiga GET ORM: /api/alp/orders, /api/alp/orders/:id, /api/alp/orders/:id/items. Model Order/Item menggunakan MKT_ORDERS/MKT_ORDER_ITEMS dan alias items/order. Data lab marketplace sama dengan sesi 30: 3 order, 4 item.

Jika tabel tersebut belum tersedia, siapkan sekali dengan SQL db/05-alp.sql di schema lab; script db:alp menolak menimpa tabel yang sudah ada:

~~~sh
npm run db:alp -- --confirm=ALP_DEV
~~~

Daftar, pagination, filter status, detail dan anak memakai method model/mixin, tanpa sequelize.query untuk endpoint lab. Checker membandingkan hasil terhadap SELECT independen dan memeriksa log alias ORM. Enam test tim diperiksa terpisah; hasil otomatis 80 poin. Bukti manual 20 poin berada di challenge/keputusan.md. Endpoint ALP tersedia pada lapisan ORM, sementara 12 endpoint inti dan lab produk tersedia di kedua lapisan.

## Pemetaan PPT

| Slide | Materi | Implementasi / bukti |
| --- | --- | --- |
| 7–10 | Satu pintu DATA_LAYER, dua proses, environment | repositories/index.js, env/, runtime.js |
| 14–19 | findAndCountAll, include, error ORM sama dengan SQL | repositories/orm/index.js, models.js, errors.js |
| 21–23 | Batas tanggal dan uang string | format.js, txnWhere(), cashflow() |
| 25–27 | BigInt sen, lock, increment/decrement, sequence | transfer(), test/scenarios.js |
| 29–34 | 11 endpoint, 22 kasus, SQL log, ROLLUP | scripts/compare*.js, examples/report-rollup.js |
| 35–39 | Porting Order/Item, model/mixin, rubrik | challenge/, models.js, check-alp.js |

Referensi resmi: [Sequelize querying](https://sequelize.org/docs/v6/core-concepts/model-querying-basics/), [raw query dan bind](https://sequelize.org/docs/v6/core-concepts/raw-queries/), [transaction](https://sequelize.org/docs/v6/other-topics/transactions/).
