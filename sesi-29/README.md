# Sesi 29 — REST API & MVC Architecture

Implementasi berdasarkan [PPT sesi 29, 50 slide](https://docs.google.com/presentation/d/15Kfg-dzrUfoQ1Kn3PftnsKdHX5ctM6QeLNbISFPh7gY/edit). Aplikasi menggabungkan CRUD nasabah, rekening, transfer dummy, kontrak OpenAPI 3.1, conditional request, dan pengantar GraphQL. Model dibagi menjadi service dan repository; JSON presenter menjadi view.

## Menjalankan di VS Code

Dari folder utama:

```sh
npm run setup
npm run start:29
```

Atau buka folder `sesi-29` langsung:

```sh
npm ci --ignore-scripts
npm start
```

Buka **http://127.0.0.1:3029**. Pilih **Sesi 29 - REST MVC** lalu **F5** untuk debugging. Node.js 24+ diperlukan. `.env` opsional untuk HOST/PORT. Seluruh data di memory dan kembali ke seed ketika restart; tidak perlu database.

```sh
npm run demo       # Jalur CRUD, ETag, idempotency, GraphQL; selesai otomatis
npm test           # 20 pengujian termasuk validasi dokumen OpenAPI
npm run dev        # Watch mode
npm run docs:build # Bangun ulang openapi.json dari script sumber
```

## Identitas demo

| Header Authorization | Peran dan izin |
| --- | --- |
| `Bearer demo-staff` | Petugas demo, seluruh operasi resource |
| `Bearer demo-customer-7` | Nasabah 7, membaca resource sendiri dan transfer dari rekening sendiri |

Token di atas adalah **identitas simulasi publik**, bukan JWT, password, atau authentication production. Semua response memiliki `X-Demo-Mode: true`. API memeriksa principal pada setiap request dan service memeriksa ownership; 401 berarti token demo tidak dikenali, 403 berarti peran/owner tidak sesuai. Backend menyimpan state bisnis dummy, bukan state percakapan client.

## Pemetaan kode ke PPT

| Slide | Materi | Implementasi |
| --- | --- | --- |
| 6–12 | Client-server, HTTP, header, correlation ID, stateless, TLS | `src/app.js`, `src/middleware/http.js`, contoh request di bawah; HTTPS dibahas sebagai kebutuhan deployment |
| 14–19 | Resource plural, safe/idempotent, aksi sebagai resource, retry | `src/routes/api.routes.js`, `src/services/bank.service.js`, repository transaction |
| 20–22 | PUT/PATCH, 201/Location, 204, 304, 409, 412 | Controller, ETag dan merge-patch, mapping domain error |
| 23–25 | Uang string, ISO time, masking, pagination, versioning | `src/lib/money.js`, `src/views/presenters.js`, prefix `/api/v1` |
| 26–29 | Kontrak OpenAPI, CRUD customer/account dan idempotency | `openapi.json`, `scripts/build-openapi.js`, seluruh route REST |
| 31–38 | MVC, controller tipis, service/repository, penghapusan nasabah dengan rekening | Folder `controllers`, `services`, `repositories`, `views` |
| 40–42 | GraphQL schema/query/mutation dan bentuk response | `src/graphql/schema.js`, `/graphql`, `/graphql/operations` |
| 43–45 | Resolver, N+1, batas depth/width, authorization | Query demo di-allowlist; service yang sama memeriksa owner termasuk nested accounts |
| 46–48 | Checklist dan rangkuman | Kontrak, pengujian, catatan batas penggunaan |

Path diberi prefix `/api/v1` untuk mendemonstrasikan versioning. `202 Accepted`, rate limiting, mutual TLS, API gateway, cache proxy, dan data loader dijelaskan pada PPT sebagai pilihan/desain; tidak dibuat sebagai endpoint fiktif. Pengujian memakai repository di memory supaya aturan dapat dipelajari tanpa Oracle.

## Kontrak REST

Dokumen lengkap dapat dibuka pada **[openapi.json](openapi.json)** atau `GET /openapi.json`. Semua endpoint di bawah membutuhkan Authorization.

| Method | Path setelah `/api/v1` | Perilaku |
| --- | --- | --- |
| GET | `/customers?page=1&pageSize=20` | Petugas: 200 collection dengan data/page/pageSize/total |
| POST | `/customers` | Petugas: 201, Location, ETag; email duplikat 409 |
| GET | `/customers/7` | Owner/petugas: 200 + ETag, atau 304 dengan If-None-Match |
| PUT | `/customers/7` | Petugas: replace utuh, wajib name/email/segment; phone yang tidak dikirim hilang |
| PATCH | `/customers/7` | Petugas: merge patch sebagian; phone null menghapus field opsional |
| DELETE | `/customers/7` | Petugas: 204 tanpa body; 409 jika masih punya rekening; pengulangan setelah terhapus 404 |
| GET/POST | `/customers/7/accounts` | Daftar rekening owner/petugas; pembukaan hanya petugas dan customer aktif |
| GET | `/accounts/3` | Owner/petugas, nomor rekening masked dan balance string |
| PATCH | `/accounts/3` | Petugas: hanya status ACTIVE/BLOCKED; balance tidak boleh dikirim |
| GET | `/accounts/3/transactions?from=2026-01-01&page=1&pageSize=20` | Mutasi dengan filter from/to inklusif dan urutan waktu + id |
| POST | `/transfers` | 201 + Location, Idempotency-Key wajib, perubahan saldo **dummy** |
| GET | `/transfers/981` | Owner rekening sumber/petugas membaca hasil transfer |

PUT/PATCH customer wajib menyertakan **If-Match** dengan ETag kuat dari GET terakhir. Tidak ada header memberi 428 PRECONDITION_REQUIRED; versi lama memberi 412 PRECONDITION_FAILED. PATCH memakai `application/merge-patch+json`; PUT/POST memakai `application/json`. Field tidak dikenal ditolak. Nominal uang adalah string dua desimal, misalnya `"250000.00"`, bukan number. Operasi matematika memakai BigInt dalam unit terkecil; response tetap string, termasuk angka besar.

GET customer menyatakan `Cache-Control: private, no-cache` untuk revalidasi melalui ETag; data tidak boleh menjadi shared cache. Endpoint lain memakai `no-store`. PageSize maksimal 100; parameter ganda, tanggal kalender palsu, dan ID di luar safe integer ditolak 400. Method tidak didukung pada path yang dikenal memberi 405 + Allow; path tidak dikenal memberi 404.

## Contoh PowerShell

Jalankan server di terminal pertama, lalu:

```powershell
$base = 'http://127.0.0.1:3029/api/v1'
$headers = @{ Authorization = 'Bearer demo-staff' }
Invoke-RestMethod "$base/customers" -Headers $headers

$current = Invoke-WebRequest "$base/customers/7" -Headers $headers
$patchHeaders = @{ Authorization = 'Bearer demo-staff'; 'If-Match' = [string]$current.Headers.ETag }
Invoke-RestMethod -Method Patch "$base/customers/7" -Headers $patchHeaders `
  -ContentType 'application/merge-patch+json' -Body '{"phone":"0800000002"}'

$transferHeaders = @{ Authorization = 'Bearer demo-customer-7'; 'Idempotency-Key' = 'A1' }
$body = '{"fromAccountId":3,"toAccountId":4,"amount":"250000.00"}'
Invoke-RestMethod -Method Post "$base/transfers" -Headers $transferHeaders -ContentType 'application/json' -Body $body
# Ulangi persis: hasil transfer yang sama, saldo dummy tidak berkurang lagi.
Invoke-RestMethod -Method Post "$base/transfers" -Headers $transferHeaders -ContentType 'application/json' -Body $body
```

Key yang sama untuk body berbeda ditolak 409 IDEMPOTENCY_CONFLICT. Key di-scope ke identitas demo. Hasil retry tetap 201 dengan Location dan header `Idempotency-Replayed: true`. Snapshot transaction menggabungkan pemeriksaan, saldo dua rekening, catatan mutasi, dan idempotency record di satu commit memory; kegagalan tidak mengubah state. Saldo awal rekening 3 adalah 14550000.00, rekening 4 adalah 5000000.00.

## GraphQL

`GET /graphql/operations` menyediakan tiga dokumen tepercaya: `CustomerName`, `CustomerAccounts`, dan mutation `RenameCustomer`. POST dokumen tersebut ke `/graphql` dengan Authorization yang sama. Contoh dari PowerShell:

```powershell
$queries = Invoke-RestMethod http://127.0.0.1:3029/graphql/operations
$payload = @{ query = $queries.CustomerAccounts; variables = @{ id = '7' } } | ConvertTo-Json -Depth 5
Invoke-RestMethod -Method Post http://127.0.0.1:3029/graphql -Headers $headers `
  -ContentType 'application/json' -Body $payload
```

CustomerName hanya meminta id/name; CustomerAccounts menambah nested accounts. RenameCustomer membutuhkan id, name, dan ifMatch, serta izin petugas. Query di luar allowlist termasuk introspection ditolak 400. Ini membatasi depth, width, jumlah operasi, dan field yang dapat dieksekusi pada demo; bukan limiter kompleksitas GraphQL umum. Error eksekusi memiliki `errors` di body HTTP 200 dan kode di extensions, sehingga client harus membaca body. Resolver tetap menggunakan service yang melakukan ownership check. Bila collection resolver diperluas, batching/data loader dibutuhkan untuk menghindari N+1 query.

## Batas penggunaan

Repository, transaksi, unique email, ETag dan idempotency berlaku pada **satu process di memory**. Restart menghapus seluruh perubahan/key; beberapa instance tidak berbagi lock. Untuk transaksi nyata diperlukan database transaction, constraint unik untuk idempotency dalam transaction yang sama, autentikasi nyata, authorization, audit, TLS dan kontrol operasional. Ini adalah latihan desain, bukan sistem transfer yang dapat memindahkan uang bank.

Referensi: [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110), [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1.0), [GraphQL](https://graphql.org/learn/), [Express error handling](https://expressjs.com/en/guide/error-handling/).
