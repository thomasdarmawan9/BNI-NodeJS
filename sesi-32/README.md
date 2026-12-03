# Sesi 32 — Sequelize ORM dan Relasi Data

Implementasi dari [PPT sesi 32, 56 slide](https://docs.google.com/presentation/d/1hNoEovHQ1cbx_H6l3WpL0miO0j800m9L4keb75UUQHI/edit). Sequelize **6.37.8**, node-oracledb **26.1.0**, SQLite **6.0.1**, Express 5, Node.js 24/26. Semua dependensi dikunci lewat package-lock.json. Folder ini mandiri.

## Jalankan tanpa Oracle di VS Code

~~~sh
npm ci
npm run start:demo
~~~

Buka http://127.0.0.1:3032. Dari folder utama: npm run start:32. F5: pilih **Sesi 32 - Demo Offline**. Halaman awal menyediakan tautan untuk mencoba query. REST Client VS Code opsional dapat membuka requests.http.

Demo menggunakan **Sequelize dan SQLite sungguhan**, bukan objek tiruan. Database :memory: baru dibuat dengan sync() biasa, diberi seed, dan dibuang saat proses berakhir. Pemasangan sqlite3 memerlukan install script native; jangan gunakan --ignore-scripts untuk sesi ini. Jika unduhan binary tidak tersedia di platform Anda, installer memerlukan tool kompilasi sqlite3. Platform CI Windows/Linux memakai Node 24/26.

SQLite memvalidasi relasi, constraint, dan rollback. SQLite tidak memiliki row lock Oracle atau presisi NUMBER yang sama. Antrean transaksi demo mencegah transaksi bertumpuk pada satu koneksi; data nominal contoh dibatasi. Pengujian Oracle terpisah membuktikan FOR UPDATE, concurrency dan pembacaan DECIMAL sebagai string.

## Oracle asli

~~~powershell
Copy-Item .env.example .env
# Isi DB_PASSWORD lokal dan arahkan ke Oracle latihan.
~~~

Gunakan Oracle yang sudah berjalan dari sesi 30/31. Jika belum ada, Compose di folder sesi-31 dapat menyiapkan database setelah .env sesi tersebut diisi. Tidak perlu Instant Client untuk Thin mode.

~~~sh
npm run db:setup -- --confirm=ALP_DEV
npm start
~~~

Perintah setup **menghapus dan membuat ulang tujuh tabel S32_*** pada schema ALP_DEV/BNI_LAB; hanya untuk data latihan yang boleh diganti. Konfirmasi harus sama dengan DB_USER. DDL Oracle langsung commit. Runtime Oracle tidak memakai sync(), alter, atau force. Skema eksplisit ada di db/01-schema.sql dan field mapping model harus sesuai dengannya.

**Penyesuaian terhadap PPT:** konsep dan relasi mengikuti Tabungan UMKM, tetapi tabel diberi prefix S32_ serta seed mandiri (3 nasabah, 3 rekening) agar latihan ORM tidak menimpa API SQL sesi 31. Ini belum penulisan ulang 12 endpoint sesi 31; bagian tersebut dibahas pada sesi 33. Relasi tambahan PROFILE/PRODUCT/junction dibangun lengkap sesuai sesi 32.

Satu instance Sequelize per proses, authenticate saat start, pool max 5, credential dari environment, logging false. Aktifkan logging:console.log pada runtime() saat belajar membaca SQL. Ctrl+C menutup HTTP dan pool. F5 Oracle atau npm run start:32:oracle dari root menjalankan mode asli.

## Materi yang dapat dicoba

| Endpoint | Contoh / hasil |
| --- | --- |
| GET /api/customers | findAndCountAll + include + distinct; page, pageSize maks. 50, q, sort=id/fullName |
| GET /api/customers?hasAccounts=true | required INNER JOIN; nasabah tanpa rekening tidak ikut |
| GET /api/customers/:id | Nested include profile, accounts.transactions, products + data junction |
| POST /api/customers | fullName, email, dailyLimit integer |
| PUT /api/customers/:id | Validasi dan instance update |
| DELETE /api/customers/:id | Constraint RESTRICT melindungi relasi |
| GET /api/accounts | BelongsTo customer; balance string dua desimal |
| GET /api/accounts/:id/transactions | Op.gte/lt, batas tanggal Jakarta inklusif, pagination stabil |
| GET /api/customers-cursor?pageSize=2 | Keyset ID menurun + nextCursor |
| GET /api/products | Produk |
| POST /api/customers/:id/products/:productId | addProduct dengan status AKTIF/NONAKTIF pada junction |
| DELETE /api/customers/:id/products/:productId | removeProduct |
| GET /api/reports/balances?minimum=1000000.00 | Raw query dengan bind $minimum + QueryTypes.SELECT |
| GET /api/examples/n-plus-one | Mengukur lazy 4 query vs eager 1 pada seed |
| POST /api/transfers | Managed transaction, debit/kredit + dua mutasi |
| PUT /api/notes/:id | text dan version; konflik versi menghasilkan 409 |

Model Customer menggunakan class extends Model/init; model lain memakai define. Semua tableName, field uppercase, tipe dan timestamps:false eksplisit. Tidak ada class field yang menimpa getter. Profile memiliki FK NOT NULL + UNIQUE; junction memakai PK pasangan FK. hasOne/belongsTo, hasMany/belongsTo dan belongsToMany dua arah memiliki alias konsisten. Relasi finansial memakai RESTRICT.

Transfer menerima {"fromAccountId":1,"toAccountId":2,"amount":"250000.00"}. Pada Oracle, dua rekening dikunci ORDER BY ID FOR UPDATE. Semua operasi menerima transaction:t. Debit dilakukan UPDATE atomik dengan kondisi saldo cukup, kemudian kredit dan dua mutasi. Kegagalan melempar error agar managed transaction rollback. Tidak ada call jaringan di dalam transaksi.

Validasi model mencakup isEmail, integer, min/max dailyLimit, dan model-wide validator. Model validation 400 VALIDATION_ERROR, unique 409 DUPLICATE, FK 409 RELATION_CONFLICT, optimistic locking 409 VERSION_CONFLICT. Detail internal hanya ada di log server. Validasi aplikasi melengkapi constraint database.

fetchTypeHandler menjaga NUMBER berskala sebagai string di Oracle; formatter string tidak mengubahnya menjadi Number. Perhitungan saldo dilakukan di database. Aggregate ORM seperti sum/max dan bind minimum pada contoh memakai Number; untuk laporan uang presisi tinggi gunakan TO_CHAR/fetch string dan pustaka decimal/sen integer, bukan menjumlahkan Number di aplikasi.

Catatan Sequelize v6 dengan field mapping uppercase: contoh hasProduct mengirim product.id. Pemanggilan dengan instance menggunakan instance.where() berisi nama field database dan dapat berbeda dari atribut saat perbandingan internal hasProduct. Mixin get/create/count/add/remove dan eager loading diuji terhadap database.

## Contoh dan pengujian

~~~sh
npm run demo
npm test
~~~

Demo memperlihatkan model, lazy/eager, query count, mixin, keyset, agregasi, transfer managed dan rollback unmanaged. Test memeriksa LEFT/INNER JOIN, distinct count, through attributes, separate:true, unique profile/junction, bulkCreate validate:true, filter injection, batas tanggal, rollback setelah debit/mutasi, dua transfer berlawanan, debit berebut saldo dan instance stale pada version:true.

Dengan Oracle dan seed baru:

~~~sh
npm run test:oracle
~~~

Skenario yang sama berjalan pada database asli, ditambah bukti NUMBER(15,2) sebesar 1234567890123.45 tetap string pada raw query dan SELECT model. Test transfer meninggalkan mutasi pada database latihan. Setup ulang untuk mengembalikan kondisi seed.

## Pemetaan PPT

| Slide | Pembahasan | Implementasi |
| --- | --- | --- |
| 6–12 | ORM, SQL, instance, pool, authenticate | src/database.js, runtime.js |
| 13–18 | define/init, mapping, DECIMAL, options, schema | src/models.js, db/01-schema.sql |
| 20–26 | 1:1, 1:N, N:M, mixin, referential integrity | models.js, seed.js, service.js |
| 27–30 | Nested include, required, separate, through, N+1 | service.js, test/scenarios.js |
| 32–37 | CRUD, Op, pagination, distinct, bind | service.js, examples/demo.js |
| 38–41 | Model validation, bulk validation, error mapping | models.js, errors.js, test/scenarios.js |
| 43–47 | ACID, managed/unmanaged, transaction:t | service.transfer(), unmanagedRollback() |
| 48–50 | Lost update, lock terurut, optimistic locking | service.js, Note version:true, concurrency tests |
| 51–54 | Pemilihan ORM/raw, schema/query/transaction | README, script setup dan seluruh test |

Isolation Oracle default READ COMMITTED; SERIALIZABLE juga didukung. Jangan memakai READ UNCOMMITTED/REPEATABLE READ sebagai level Oracle. Penambahan isolation/retry harus mempertimbangkan operasi idempoten; contoh ini tidak mengulang transfer otomatis.

Referensi: [Sequelize v6 models](https://sequelize.org/docs/v6/core-concepts/model-basics/), [associations](https://sequelize.org/docs/v6/core-concepts/assocs/), [eager loading](https://sequelize.org/docs/v6/advanced-association-concepts/eager-loading/), [transactions](https://sequelize.org/docs/v6/other-topics/transactions/), [optimistic locking](https://sequelize.org/docs/v6/other-topics/optimistic-locking/).
