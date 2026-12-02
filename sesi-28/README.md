# Sesi 28 — Express Middleware & Request Handling

Implementasi berdasarkan [PPT sesi 28, 50 slide](https://docs.google.com/presentation/d/1yQ8WzKZZKAndXvPU1zDJP7SzFY_LZ_LWGwRVxCQyVzY/edit). Aplikasi simulasi transfer memperlihatkan middleware pipeline, parser JSON/form, rule validasi, allowlist field, log aman, serta centralized error handler.

## Menjalankan di VS Code

Jika membuka folder utama `BNI NodeJS`:

```sh
npm run setup
npm run start:28
```

Jika membuka folder `sesi-28` langsung:

```sh
npm ci --ignore-scripts
npm start
```

Buka **http://127.0.0.1:3028** untuk form simulasi. Submit form memakai URL-encoded body dan header `X-Channel: WEB`; hasil ditampilkan sebagai teks JSON. Tidak ada dana yang dipindahkan. Pilih **Sesi 28 - Express Middleware** di **Run and Debug** lalu **F5** untuk debugging; konfigurasi tersedia di folder utama dan folder sesi.

Node.js **24+** diperlukan. Dependency: Express 5 dan Helmet, dengan versi persis di package.json dan lockfile. `.env` opsional; `Copy-Item .env.example .env` di PowerShell untuk mengubah port. `npm run dev` menjalankan watch mode. **Ctrl+C** menghentikan server.

```sh
npm run demo  # Server sementara, jalur sukses dan gagal, berhenti otomatis
npm test     # Pengujian perilaku middleware dan HTTP
```

## Analisis dan pemetaan ke PPT

| Slide | Materi dan penerapan | File utama |
| --- | --- | --- |
| 6–9 | Lifecycle, next, request context, response header ID | `src/app.js`, `src/middleware/request-context.js` |
| 10–11 | next(), next(err), next('route'), next('router'), scope | `src/routes/examples.routes.js` |
| 12–14 | Built-in parser/static, third-party Helmet, middleware custom | `src/app.js`, `src/routes/examples.routes.js`, package/lockfile |
| 15–16 | hrtime, finish, request ID, log tanpa credential/query/body | `src/middleware/request-logger.js` |
| 17–18 | Middleware factory, channel, urutan pemasangan | `src/middleware/require-channel.js`, `src/app.js` |
| 20–22 | params/query/body/header, paging, sorting allowlist | `src/validation/query.js`, `src/routes/api.routes.js` |
| 23–27 | Parser JSON/form, tipe Content-Type, limit, req.body undefined | `src/app.js`, `src/middleware/require-content-type.js` |
| 29–31 | Syntactic validation, rule deklaratif, kumpulkan details, pick allowlist | `src/validation/transfer.rules.js`, `src/middleware/validate-body.js` |
| 32–33 | Parser sebelum validator, limit 10kb per transfer, nominal JSON vs form | `src/app.js`, `src/routes/api.routes.js`, normalizer |
| 34–35 | Trim note, validasi setelah normalisasi, cegah mass assignment | `src/middleware/validate-body.js`, `src/services/transfers.service.js` |
| 37–41 | Operational/programmer error, status/code/message/details/requestId, AppError | `src/errors.js`, `src/middleware/error-handler.js` |
| 42–43 | Throw sync, rejection async, error callback diteruskan dengan next | `src/routes/examples.routes.js` |
| 44–46 | 404 lewat handler yang sama, Helmet, body limit, x-powered-by off | `src/app.js`, error handler dan tests |
| 47–48 | Diskusi dan rangkuman | Catatan batas penggunaan di bawah |

PPT menyebut `pick` dan logger sebagai helper tanpa definisi lengkap; implementasi melengkapinya dengan allowlist `Object.fromEntries` dan logger JSON. Pagination memilih **tolak input salah dengan 400** secara konsisten, salah satu pilihan yang disebut pada slide 21. Tidak ada SQL pada sesi ini; mapping sort menunjukkan bagaimana pilihan client dibatasi sebelum data source dipakai.

## Urutan middleware

1. **Request context** membuat UUID server dan header `X-Request-Id`.
2. **Request logger** memasang listener `finish` untuk status serta durasi akhir.
3. **Helmet** memasang security header, lalu parser membaca body sesuai Content-Type.
4. **Parser transfer khusus 10kb** dipasang sebelum parser umum 100kb. Jika dibalik, body dapat terlanjur terbaca dengan batas yang lebih longgar.
5. **Router transfer:** media type → channel → normalisasi → validasi → controller → service → repository.
6. **404** memanggil next(AppError); **error handler empat parameter** menjadi satu tempat membentuk response error.

Satu middleware harus memanggil next atau mengirim response. Demo sengaja tidak membuat endpoint yang menggantung atau melempar error callback tanpa handler agar aplikasi tetap dapat dipakai.

## Endpoint utama

| Method | Path | Hasil |
| --- | --- | --- |
| GET | `/` | Form simulasi yang dapat dicoba di browser |
| GET | `/health` | Status dan nomor sesi |
| POST | `/api/transfers` | JSON atau form; validasi, channel, semantic checks, 201 |
| GET | `/api/transfers` | Daftar simulasi pada process saat ini |
| GET | `/api/transactions?page=1&size=2&sort=amount` | Query allowlist + pagination |
| POST | `/api/echo` | Contoh parser umum 100kb, hanya mengembalikan tipe body dan daftar key |
| GET | `/examples/flow` | Trace `path-prefix → router → route → handler` |
| GET | `/examples/skip-route/0` | Melompati handler normal melalui next('route') |
| GET | `/examples/skip-route/1` | Handler normal |
| GET | `/examples/skip-router` | 401; tambahkan `X-Demo: yes` untuk masuk child router |
| POST | `/examples/body/text` | `text/plain` → string dan panjang byte |
| POST | `/examples/body/raw` | `application/octet-stream` → Buffer dan panjang byte |
| GET | `/examples/errors/sync` | Throw sync, 409 |
| GET | `/examples/errors/async` | Rejected Promise, 503 |
| GET | `/examples/errors/callback` | Error fs callback diteruskan next, 503 |
| GET | `/examples/errors/internal` | Bug simulasi, 500 tanpa stack trace di response |
| GET | `/examples/errors/status/401`, `/403`, `/409`, `/429` | Kontrak error untuk status yang dibahas pada PPT |

Prefix lengkap contoh terakhir adalah `/examples/errors/status/<status>`. Endpoint `/examples` khusus pembelajaran; entry point server mematikannya ketika `NODE_ENV=production`. Tidak ada sistem authentication atau rate limiter nyata yang disiratkan oleh endpoint status demo.

## Body transfer dan aturan

```json
{
  "to": "1234567890",
  "amount": 250000,
  "note": "Latihan middleware"
}
```

- `to`: string tepat **10 digit**. Tujuan dummy `1234567890` aktif; `1234567891` blocked; nomor lainnya tidak ditemukan.
- `amount`: **safe integer Rupiah positif**. JSON string `"250000"` ditolak. Form menghasilkan string sehingga dikonversi eksplisit hanya jika digit utuh; kosong, array, pecahan dan exponent form ditolak.
- `note`: opsional, string maksimal 100 karakter setelah trim.
- Header `X-Channel` harus `MOBILE` atau `WEB`. Ini **contoh factory**, bukan authentication: header client dapat dipalsukan.
- Field di luar allowlist diabaikan. `role`, `balance`, `sourceAccount`, dan `status` dari client tidak diteruskan ke service. Status hasil selalu ditentukan server sebagai `SIMULATED`.
- Saldo sumber dummy **1000000**, limit nominal **25000000**. Service memeriksa tujuan, status, limit dan saldo, tetapi **tidak mendebit/mengkredit**. Simulasi tidak mengurangi saldo dan tidak memiliki jaminan transaksi. Riwayat tersimpan hanya di memory sampai restart.

Query `page` default 1; `size` default 20 dan maksimal 100; keduanya integer positif. `sort` hanya `date` atau `amount`. Parameter ganda, array, `toString`, `__proto__`, atau input salah ditolak 400. `req.query` tidak dimutasi; hasil parsing ditempatkan di variable baru.

## Contoh PowerShell

Jalankan server di terminal pertama, lalu di terminal kedua:

```powershell
Invoke-RestMethod http://127.0.0.1:3028/health

Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3028/api/transfers `
  -Headers @{ 'X-Channel' = 'MOBILE' } -ContentType 'application/json' `
  -Body '{"to":"1234567890","amount":250000,"note":"Latihan"}'

Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3028/api/transfers `
  -Headers @{ 'X-Channel' = 'WEB' } -ContentType 'application/x-www-form-urlencoded' `
  -Body 'to=1234567890&amount=250000&note=Latihan'

Invoke-RestMethod 'http://127.0.0.1:3028/api/transactions?sort=amount&page=1&size=2'
Invoke-RestMethod http://127.0.0.1:3028/examples/flow
```

## Kontrak error dan logging

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input tidak valid",
    "details": [{ "field": "amount" }],
    "requestId": "UUID-dari-server"
  }
}
```

`requestId` sama dengan header response. `details` hanya berisi nama field; tidak menyertakan nilai input. JSON rusak dipetakan menjadi 400 VALIDATION_ERROR; body berlebih menjadi 413 BODY_TOO_LARGE; lebih dari 20 parameter pada form transfer menjadi 413 TOO_MANY_PARAMETERS; charset/encoding tidak didukung mempertahankan 415. Body dengan media type salah juga 415.

Logger mencatat method, **pola route yang ditentukan server**, status, durasi dan request ID saat finish. Path unmatched menjadi `UNMATCHED`. Ini lebih ketat daripada mencatat req.path mentah karena parameter path juga bisa mengandung data sensitif. Body, nomor rekening, query, PIN, OTP dan Authorization tidak dicatat. Bug internal dicatat dengan stack trace di server; response 500 hanya berisi pesan umum. Error 503 operational yang dikenal mempertahankan kode RATE_UNAVAILABLE agar contoh timeout/service unavailable dapat dibedakan.

Helmet di development tidak memaksa upgrade localhost HTTP menjadi HTTPS. Konfigurasi production menyalakan kembali kebijakan HTTPS; deployment nyata tetap membutuhkan TLS/reverse proxy. CORS hanya dibahas sebagai pilihan pada PPT dan tidak ditambahkan karena halaman dan API contoh memakai origin yang sama. Upload multipart, authentication/authorization, rate limiting login, cookie session, CSRF dan database transaction bukan implementasi sesi ini. Bila beralih memakai cookie untuk form, proteksi CSRF harus dirancang bersama authentication.

## Verifikasi

**24 pengujian** mencakup request ID, finish logger, security header, body JSON/form, allowlist dan mass assignment, tipe nominal, kumpulan details, channel, media type, semantic validation, query ganda/prototype key, JSON rusak, batas body aktual termasuk chunked, perbedaan limit route dan parser umum, charset/encoding, parameterLimit, raw/text parser, scope/next route/router, sync/async/callback error, 500 aman, log tanpa data sensitif, static form, examples off, dan delegasi ketika headersSent.

Referensi: [Express middleware](https://expressjs.com/en/guide/using-middleware/), [body-parser](https://expressjs.com/en/resources/middleware/body-parser/), [error handling](https://expressjs.com/en/guide/error-handling/), [Helmet](https://helmet.js.org/).
