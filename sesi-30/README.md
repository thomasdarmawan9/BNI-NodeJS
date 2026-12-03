# Sesi 30 — Oracle Database Integration with Node.js

Implementasi berdasarkan [PPT sesi 30, 44 slide](https://docs.google.com/presentation/d/1EaNhRFHj9Qvae-Eq7KGjUQC79Ejkk6RDabgg_4FBe8I/edit). Tersedia **demo offline** untuk langsung mencoba API, dan **mode Oracle Thin** untuk latihan pool, bind variable, CRUD, commit/rollback, serta endpoint ALP.

## Mulai tanpa Oracle di VS Code

Dari folder utama proyek:

```sh
npm run setup
npm run start:30
```

Atau buka folder `sesi-30` langsung:

```sh
npm ci --ignore-scripts
npm run start:demo
```

Buka **http://127.0.0.1:3030/health**. Mode ini mengembalikan **`db: "demo"`**, `mode: "demo"`, dan `pool: null`; tidak mengklaim ada koneksi Oracle. Pilih **Sesi 30 - Demo Offline** lalu **F5** jika ingin debugging. `.env` dan database tidak dibutuhkan untuk mode ini. Node.js 24+ diperlukan.

Perintah dari folder sesi-30:

```sh
npm run demo          # Demo endpoint dengan fixture, berhenti otomatis
npm test              # 24 pengujian offline: HTTP, pool mock, config, SQL runner, ALP
npm run cek:lab:demo  # Penilaian latihan ALP offline, maksimum 80; bukan bukti koneksi Oracle
```

## Mode Oracle asli

Siapkan Oracle Free dengan service **FREEPDB1**, port **1521**, serta user lab **ALP_DEV** seperti prasyarat sesi 21. Driver memakai **Thin mode**, sehingga tidak memerlukan Instant Client. Package driver dikunci ke 26.1.0; materi memperagakan 26.0.0. `.env` memakai loader bawaan Node.js.

Di terminal folder sesi-30:

```powershell
Copy-Item .env.example .env
# Buka .env di VS Code dan isi DB_PASSWORD. Jangan commit atau kirim password ke chat.
```

Isian yang disediakan:

```dotenv
DB_USER=ALP_DEV
DB_PASSWORD=ISI_PASSWORD_ALP_DEV
DB_CONNECT_STRING=localhost:1521/FREEPDB1
PORT=3030
DB_POOL_MIN=1
DB_POOL_MAX=5
DB_QUEUE_TIMEOUT=3000
DB_CALL_TIMEOUT=5000
```

Port HTTP 3030 dipakai agar tidak bentrok dengan sesi 26. Ubah PORT menjadi 3000 jika ingin mengikuti URL pada PPT persis. Variabel environment yang sudah ada mengungguli isi `.env`.

### Schema dan data latihan

Jika belum mempunyai Oracle dan Docker Desktop sudah tersedia, project menyertakan Compose opsional. Setelah DB_PASSWORD pada `.env` diisi dengan password lab pilihan sendiri:

```sh
docker compose --env-file .env up -d --wait
docker compose ps
```

Container bernama `oracle-bni-sesi30`, memakai image komunitas gvenzl yang juga dipakai workflow CI, dengan user APP_USER dari DB_USER. Port 1521 hanya dipublikasikan ke localhost dan data disimpan di volume tersendiri. Jalankan `docker compose stop` untuk menghentikannya tanpa membuang volume. Jika Oracle sudah tersedia dari sesi 21, cukup gunakan server tersebut; Compose tidak wajib. Setelah container healthy, lanjutkan reset schema lab di bawah.

`db/00-drop.sql`, `01-schema.sql`, dan `02-seed.sql` menyediakan empat tabel Tabungan UMKM. Reset **menghapus isi BRANCHES, CUSTOMERS, ACCOUNTS dan TRANSACTIONS** pada schema lab. Jalankan hanya pada data simulasi yang boleh diganti:

```sh
npm run db:reset -- --confirm=ALP_DEV
```

Konfirmasi harus sama dengan DB_USER; script hanya menerima ALP_DEV atau BNI_LAB dan memeriksa flag sebelum membuka koneksi. DDL Oracle melakukan commit sendiri, sehingga reset tidak dapat dibatalkan hanya dengan rollback. File SQL ini memerlukan Oracle 23+ untuk `DROP TABLE IF EXISTS`.

Seed adalah **rekonstruksi deterministik**, bukan salinan file seed beku sesi 22 yang tidak tersedia pada folder PPT. Struktur dan contoh dilengkapi dari materi DDL yang dirujuk sesi 30. Angka acuannya sama: **3 cabang, 12 nasabah, 15 rekening, 125 transaksi, total saldo 218000000.00, 6 UMKM dan 6 INDIVIDU**. Nasabah 1 bernama Rina Contoh dan mempunyai SIM-1000001/SIM-1000002. Setoran seed menjumlah tepat ke saldo masing-masing rekening. Nama/riwayat lengkap di luar contoh PPT adalah data simulasi buatan project ini.

Setelah schema siap:

```sh
npm run cek   # Standalone connection: Thin, schema, FREEPDB1, jumlah nasabah
npm start     # Oracle asli: fail fast, buka pool sebelum HTTP listen
```

Dari folder utama gunakan `npm run start:30:oracle`, atau konfigurasi F5 **Sesi 30 - Oracle Thin**. Tidak ada fallback otomatis: jika credential salah atau Oracle mati, mode asli berhenti/gagal secara jelas; tidak berpindah diam-diam ke fixture.

`GET /health` pada mode asli benar-benar menjalankan SELECT dari dual. Berhasil memberi `db: "up"`, waktu `+07:00`, status pool, latency; gagal memberi **503** dengan `db: "down"` tanpa password, connect string, atau stack trace di response. Ctrl+C/SIGTERM menghentikan penerimaan HTTP, menunggu request, lalu menutup pool.

### Endpoint baca

| Method | Path | Hasil |
| --- | --- | --- |
| GET | `/health` | Mode, hasil query health, dbTime, status pool |
| GET | `/api/customers` | `{ data, total }`, urut customer_id |
| GET | `/api/customers?segment=UMKM&q=contoh` | 6 nasabah UMKM pada seed standar |
| GET | `/api/customers/1` | Object camelCase, id number |
| GET | `/api/customers/999` | 404 NOT_FOUND |
| GET | `/api/customers/abc` | 400 VALIDATION_ERROR, sebelum query |
| GET | `/api/customers/1/accounts` | Dua rekening; balance tetap string |

Semua nilai filter/ID lewat bind. SQL tetap berada di `src/db/sql.js`; repository hanya mengirim binds. Field ditulis eksplisit, tanpa SELECT *. NUMBER diambil sebagai string melalui fetchAsString; mapper hanya mengonversi id/count yang masih safe integer. Seperti PPT, string uang Oracle dapat berupa `"14550000"` atau `".3"`; sesi ini tidak memaksa format dua desimal pada hasil driver. Fixture offline memakai dua desimal. Format terstandar menjadi pekerjaan sesi 31.

### CRUD dasar dengan commit

```sh
npm run crud
```

Script membuat **satu record nasabah uji miliknya sendiri** dengan CIF/email unik, mengubahnya, menghapusnya, kemudian mengulang DELETE. Hasil rowsAffected adalah **1, 1, 1, 0**. INSERT memakai RETURNING INTO bind OUT; setiap unit perubahan di-commit eksplisit. Helper transaction me-rollback jika task gagal dan selalu mengembalikan koneksi di finally. Jika langkah setelah INSERT gagal, cleanup hanya menarget record uji dengan pasangan id+CIF yang dibuat script tersebut. Jumlah nasabah kembali ke kondisi awal. Tidak ada endpoint CRUD/transfer Oracle sebelum sesi 31.

Peraga opsional, hanya setelah Oracle tersedia, dari folder sesi-30:

```sh
node --env-file=.env examples/pool-vs-connect.js
node --env-file=.env examples/lupa-close.js
node --env-file=.env examples/sql-injection.js
node examples/thick-mode.js
```

Benchmark memakai 10 query agar ringan; angka durasi adalah hasil pengukuran mesin masing-masing, bukan angka tetap PPT. Lupa-close sengaja menahan dua koneksi lalu menunjukkan timeout, tetapi melepaskan keduanya di finally dan membuktikan query pulih. Contoh SQL rentan terbatas pada SELECT dengan payload konstan di schema lab; query rentan tidak digunakan HTTP server. Thick mode hanya peraga opsional dengan Instant Client yang sudah tersedia dan `ORACLE_CLIENT_LIB_DIR`; aplikasi utama tetap Thin.

## Lab ALP tema marketplace

Contoh tema tim adalah **orders dan items**, sesuai contoh pada PPT. Konfigurasi dokumentasinya di `challenge/lab-alp.json`; query dan mapper tetap ditulis eksplisit dalam source, bukan dibuat dari nama tabel kiriman client.

Pada Oracle lab baru, buat tabel contoh tambahan sekali:

```sh
npm run db:alp -- --confirm=ALP_DEV
```

Perintah ini membuat MKT_ORDERS/MKT_ORDER_ITEMS dan seed 3 order/4 item. Tidak menimpa tabel ALP yang sudah ada; jika nama tabel sudah digunakan, gunakan schema lab lain atau sesuaikan source dengan tema tim. `db:reset` hanya menyentuh empat tabel Tabungan UMKM dan membiarkan tabel MKT_*.

| GET | Respons |
| --- | --- |
| `/api/alp/orders` | 200 `{ data, total }`, id berurutan |
| `/api/alp/orders?status=PAID` | Dua order, exact match, nilai lewat bind |
| `/api/alp/orders/1` | Object detail |
| `/api/alp/orders/999` | 404 NOT_FOUND |
| `/api/alp/orders/abc` | 400 VALIDATION_ERROR |
| `/api/alp/orders/1/items` | Hanya item order 1; parent hilang tetap 404 |

`challenge/alp.test.js` berisi **6 test** dengan status dan isi, termasuk input gagal serta injection. Mode biasa menjalankan fixture; mode integrasi menjalankan Oracle asli:

```sh
npm run test:oracle # 6 integration test Oracle + 6 test ALP, membutuhkan schema+seed
npm run cek:lab    # Baseline SELECT Oracle, GET endpoint, lalu test tim
```

`cek:lab` mengevaluasi 10 kriteria otomatis maksimum **80** dan memberikan exit code 1 jika belum penuh; 20 poin review/demo tetap dinilai manusia. Mode Oracle membaca baseline dari SELECT terpisah, bukan memercayai isi response. `cek:lab:demo` sengaja berlabel latihan offline; tidak diklaim sebagai penilaian resmi kelas atau bukti driver terhubung.

## Pemetaan ke PPT

| Slide | Pembahasan | Implementasi |
| --- | --- | --- |
| 2–5 | Prasyarat Oracle dan data UMKM | `.env.example`, schema, fixture, panduan di atas |
| 7–12 | Driver Thin/Thick, connect string, environment | `src/config.js`, `examples/thick-mode.js`, `scripts/cek-koneksi.js` |
| 13–15 | Seed 3/12/15/125 dan standalone connection | `db/`, `fixtures/data.js`, `scripts/build-seed.js`, `scripts/db-reset.js` |
| 17–24 | Pool, lifecycle, close finally, fail fast, troubleshooting | `src/db/oracle.js`, `src/runtime.js`, `src/server.js`, peraga pool |
| 26–27 | Health SELECT, 200/503, zona waktu | `src/app.js`, `SQL.health` |
| 29–33 | Bind, NUMBER string, filter, 200/404/400, data anak | `src/db/sql.js`, repositories, routes customers, injection demo |
| 35–36 | INSERT RETURNING, UPDATE, DELETE dan commit | `scripts/crud-steps.js`, `scripts/crud-dasar.js`, db.transaction |
| 37–40 | Lab ALP dan cek otomatis | `challenge/`, routes alp, repository alp, `scripts/cek-lab.js` |
| 42–43 | Takeaways dan batas ke sesi 31 | README, pengujian dan entry point terpisah |

## Troubleshooting dan verifikasi

| Error | Tindakan |
| --- | --- |
| DB_PASSWORD belum diisi | Isi `.env`; untuk offline gunakan start:demo |
| ORA-01017 | Periksa credential lab di `.env` |
| NJS-518 | Periksa service FREEPDB1 |
| NJS-503 / koneksi ditolak | Periksa Oracle/container dan port 1521 |
| NJS-040 | Pool penuh; periksa close di finally |
| ORA-00942 | Schema/seed belum tersedia, atau user mengarah ke schema berbeda |
| ORA-00955 saat db:alp | Nama tabel ALP sudah digunakan; jangan menghapus data tim tanpa pemeriksaan |
| EADDRINUSE | Ganti PORT pada `.env` |

Workflow **Oracle integration** di GitHub menyediakan database sementara tersendiri, membuat schema BNI_LAB, lalu menjalankan standalone connection, pengujian SQL/HTTP, precision NUMBER, commit/rollback, password salah, serta cek ALP. Workflow Node.js checks tetap menjalankan seluruh sesi pada Windows/Linux dengan Node.js 24/26 tanpa database lokal. Hasil masing-masing tersedia di Actions; pengujian driver dengan mock dibedakan dari integrasi Oracle nyata.

Referensi: [koneksi dan pool](https://node-oracledb.readthedocs.io/en/latest/user_guide/connection_handling.html), [bind](https://node-oracledb.readthedocs.io/en/latest/user_guide/bind.html), [transaksi](https://node-oracledb.readthedocs.io/en/latest/user_guide/txn_management.html), [container untuk CI](https://github.com/gvenzl/oci-oracle-free).
