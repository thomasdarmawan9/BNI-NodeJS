# Sesi 27 — Express.js Fundamentals & Routing

Implementasi berdasarkan [PPT sesi 27, 54 slide](https://docs.google.com/presentation/d/19HYUpTh9FBTkomduz2TTXq0ZJ8rELmA329M82HbQrCU/edit). Aplikasi rekening dummy memperlihatkan alur **routes → controllers → services → repository**, JSON API, serta halaman EJS dengan static CSS.

## Menjalankan di VS Code

Jika membuka folder utama `BNI NodeJS`, gunakan:

```sh
npm run setup
npm run start:27
```

Jika membuka folder `sesi-27` langsung:

```sh
npm ci --ignore-scripts
npm start
```

Buka **http://127.0.0.1:3027** atau **http://127.0.0.1:3027/accounts**. Untuk debugging, pilih konfigurasi **Sesi 27 - Express Routing dan EJS** di **Run and Debug** lalu **F5**. Konfigurasi tersedia dari folder utama maupun folder sesi. Hentikan server dengan **Ctrl+C**.

Node.js **24+** diperlukan. Dependency dikunci ke versi persis dalam `package.json` dan `package-lock.json`; gunakan `npm ci` untuk memasang versi yang sama. Tidak perlu database. Semua data ada di memory dan di-reset ketika aplikasi dibuat ulang.

Perintah tambahan dari folder sesi-27:

```sh
npm run dev   # Watch mode
npm run demo  # Server sementara, coba endpoint, lalu berhenti otomatis
npm test      # Pengujian perilaku
```

`.env` tidak wajib. Untuk mengubah port melalui PowerShell, salin `Copy-Item .env.example .env`, ubah `PORT`, lalu jalankan ulang. Bila port terpakai, startup mencetak `START_FAILED EADDRINUSE`.

## Analisis dan pemetaan ke PPT

| Slide | Materi dan penerapan | File utama |
| --- | --- | --- |
| 6–9 | Express di atas HTTP, helper response, sintaks Express 5 | `src/app.js`, `src/routes/examples.routes.js` |
| 10–14 | Setup ESM, npm scripts, dependency, lockfile, listen error | `package.json`, `package-lock.json`, `src/config.js`, `src/server.js` |
| 16–20 | Separation of concerns dan pemisahan app/server | Folder `routes`, `controllers`, `services`, `repositories` |
| 21–23 | Route memetakan URL; controller menerjemahkan HTTP; service memeriksa status rekening | `accounts.routes.js`, `accounts.controller.js`, `accounts.service.js` di layer masing-masing |
| 24 | Layer tambahan digunakan untuk contoh pertumbuhan aplikasi | Repository di memory yang dapat diganti tanpa mengubah HTTP |
| 26–30 | Method, parameter, konversi tipe, `router.param` | `src/routes/accounts.routes.js`, `src/lib/input.js` |
| 31 | Optional braces, wildcard bernama, array path | `src/routes/examples.routes.js` |
| 32–33 | Query filter dan pagination, array dari parameter ganda | `src/controllers/accounts.controller.js`, `src/lib/input.js` |
| 34–36 | Prefix, nested Router, `mergeParams`, summary sebelum id | `src/app.js`, `src/routes/accounts.routes.js` |
| 37–40 | 404 JSON/HTML, response helpers, satu response, async error Express 5 | `src/middleware/error-handler.js`, `src/app.js`, route examples |
| 42–43 | Static root absolut, maxAge, index false, dotfile diabaikan | `src/app.js`, `public/app.css` |
| 44–47 | SSR, setup EJS, partial, helper Rupiah, masking sebelum view | `src/routes/web.routes.js`, `views/`, `src/lib/format.js` |
| 48–50 | Escape output, locals terpilih, `x-powered-by` off | Template memakai `<%=`, konfigurasi `src/app.js` |
| 51–52 | Diskusi dan rangkuman | Catatan di bawah, `test/app.test.js` |

Slide pembuka, agenda, pemisah bab dan referensi tidak memerlukan program tersendiri. Database pada diagram PPT diganti repository di memory untuk praktik sesi ini; integrasi Oracle dibahas pada sesi berikutnya.

## Endpoint utama

| Method | Path | Hasil |
| --- | --- | --- |
| GET | `/` | Halaman awal dengan tautan praktik |
| GET | `/accounts` | Tabel rekening dalam HTML EJS |
| GET | `/health` | JSON status, session 27 |
| GET | `/api/accounts` | Daftar rekening dengan nomor masked |
| GET | `/api/accounts/summary` | Total 3 rekening; 2 aktif, 1 blocked; saldo aktif 7500000 |
| GET | `/api/accounts/7` | Detail rekening aktif |
| GET | `/api/accounts/7/balance` | Saldo 5000000, currency IDR |
| GET | `/api/accounts/8/balance` | 409 `ACCOUNT_BLOCKED` |
| GET | `/api/customers/1/accounts` | Nested Router membaca parameter customerId milik parent |
| GET | `/api/customers/1/accounts/SAV` | Rekening nasabah 1 dengan tipe SAV |
| GET | `/api/transactions?type=CREDIT&page=1&size=2` | Filter dan pagination |
| GET | `/assets/app.css` | CSS melalui express.static |

API diberi prefix `/api` agar API dan halaman SSR dapat menggunakan domain rekening yang sama tanpa bertabrakan, sesuai pemisahan router yang dijelaskan PPT.

Route lab untuk slide 28, 31, dan 38:

| Path | Praktik |
| --- | --- |
| `/examples/users` dan `/examples/users/7` | `/users{/:id}` → id null atau 7 |
| `/examples/files/a/b.csv` | `/*path` → array `['a', 'b.csv']`; tidak membaca filesystem |
| `/examples/catch-all/` dan `/examples/catch-all/a/b` | `/{*splat}` termasuk root router |
| `/examples/hello` dan `/examples/hi` | Array path dengan `res.send` |
| `/examples/old-home` | Redirect tetap ke `/` |
| `/examples/status` | `res.sendStatus(204)` |
| `/examples/methods` | GET/POST/PUT/PATCH/DELETE; POST memberi 201 + Location, DELETE memberi 204 |
| `/examples/only-get` | `router.all` menolak method selain GET/HEAD dengan 405 + Allow |

Route `/examples/methods` menunjukkan dispatch method dan helper response; tidak memodifikasi rekening. Method yang tidak didaftarkan pada route lain mengikuti 404 fallback Express, bukan otomatis menjadi 405.

## Contoh PowerShell

Biarkan server berjalan, lalu buka terminal kedua:

```powershell
Invoke-RestMethod http://127.0.0.1:3027/health
Invoke-RestMethod http://127.0.0.1:3027/api/accounts/summary
Invoke-RestMethod http://127.0.0.1:3027/api/accounts/7/balance
Invoke-RestMethod 'http://127.0.0.1:3027/api/customers/1/accounts/SAV'
Invoke-RestMethod 'http://127.0.0.1:3027/api/transactions?type=CREDIT&page=1&size=2'
Invoke-RestMethod -Method Post http://127.0.0.1:3027/examples/methods
```

## Keputusan implementasi

- Service bebas dari `req` dan `res`. Repository hanya mengurus data. Domain error dipetakan menjadi HTTP oleh middleware; rekening tidak ada menghasilkan 404, rekening blocked menghasilkan 409.
- ID harus string digit positif dan safe integer. `1e0`, desimal, nol, serta angka di luar batas aman ditolak. Filter hanya menerima DEBIT/CREDIT; page dan size salah, parameter ganda, atau size di atas 100 ditolak 400 secara konsisten.
- `/summary` dipasang sebelum `/:id`. Error async tidak dibungkus `.catch(next)` tambahan karena aplikasi memakai Express 5. Callback biasa tetap memerlukan penanganan sendiri; contoh detailnya ada di sesi 28.
- Formatter Rupiah dibuat sekali lewat `Intl.NumberFormat` dan dipasang di `app.locals`. Service menghapus nomor rekening utuh dari DTO; saldo blocked tidak diteruskan ke view. Template meng-escape nama dan nilai dengan `<%=`. `<%-` hanya dipakai untuk partial tepercaya yang ditentukan server.
- Query/body tidak diteruskan utuh ke `res.render`. Static root hanya `public/`, dihitung dari lokasi module sehingga aman saat script dijalankan dari folder lain.
- Prasyarat PPT menyebut Node.js 26, sedangkan contoh engines memakai `>=24`. Project mempertahankan Node.js 24+ dan diuji bersama Node.js 26. Versi Express dikunci ke major 5; sintaks wildcard Express 4 tidak dipakai.

Data dummy ini tidak dilindungi authentication/ownership check. Struktur repository disediakan untuk belajar layering, bukan sebagai sistem rekening sungguhan. Tidak ada query Oracle atau penyimpanan finansial pada sesi ini.

## Verifikasi

**16 pengujian** mencakup health, route precedence, validasi parameter/query, nested Router, seluruh contoh method, wildcard Express 5, redirect, masking, escaping EJS terhadap nama berisi script, static root, 404 HTML/JSON, domain error, dan rejection async tanpa kebocoran detail internal. `npm run demo` mencoba endpoint serta memastikan HTML dan CSS dapat disajikan.

Referensi: [Express 5 migration](https://expressjs.com/en/guide/migrating-5/), [routing](https://expressjs.com/en/guide/routing/), [error handling](https://expressjs.com/en/guide/error-handling/), [EJS](https://ejs.co/).
