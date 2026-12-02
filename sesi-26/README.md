# Sesi 26 — Node.js File System, Streams & HTTP

Implementasi dan analisis [PPT sesi 26, 55 slide](https://docs.google.com/presentation/d/1BORp-_hsKF4984tR30uCWmBlK8BwDbXA6JNcWtiaC_c/edit). Tujuannya adalah menangani I/O file dengan benar, memproses mutasi per chunk, serta membangun server HTTP native lengkap dengan routing dan penanganan error.

## Menjalankan

Dari folder proyek:

```sh
cd sesi-26
npm run demo
npm test
npm start
```

Node.js 24+ diperlukan. Semua module adalah bawaan Node.js; tidak perlu install package atau database. `npm run demo` berhenti otomatis; `npm start` menjalankan server di **http://127.0.0.1:3000** sampai **Ctrl+C**. `npm run dev` me-restart server ketika kode berubah.

Konfigurasi opsional di PowerShell:

```powershell
Copy-Item .env.example .env
# Ubah PORT jika 3000 sudah dipakai, misalnya PORT=3001.
npm start
```

Server membuat `data/records.json` dan `data/audit.log` saat startup. Data dipertahankan saat restart. Lokasi `DATA_DIR` relatif terhadap folder sesi-26; path tidak bergantung pada terminal sedang berada di folder mana. `.env`, `data/`, dan `output/` tidak masuk Git.

## Analisis dan pemetaan ke PPT

| Slide | Pembahasan dan tujuan praktik | File | Perintah di folder sesi-26 |
| --- | --- | --- | --- |
| 6–9 | fs/promises, read/write/append, Buffer tanpa encoding, path module | `examples/01-file-system.js`, `src/config.js` | `npm run demo:fs` |
| 10 | Path traversal dan server menentukan lokasi file | `src/lib/files.js`, mapping statement di `src/app.js` | `npm run demo:fs` |
| 11–14 | Partial write, lost update, file temp + rename, queue, err.code | `src/lib/files.js`, `src/store.js` | `npm run demo:fs` |
| 16–18 | Buffer, byte vs karakter, Base64, UTF-8 terpotong | `examples/02-buffer.js` | `npm run demo:buffer` |
| 19–26, 28 | Readable/Writable/Transform, backpressure, pipeline, baris terakhir, total mutasi | `examples/03-streams.js`, `src/lib/line-splitter.js`, `src/lib/csv.js` | `npm run demo:stream` |
| 23–24 | write false, drain, pipeline ke consumer lambat | `examples/05-backpressure.js` | `npm run demo:backpressure` |
| 27 | readline per baris + handler error sumber | `examples/04-readline.js` | `npm run demo:readline` |
| 30–38 | Native HTTP, req/res, URL, route table, status, JSON response | `src/app.js`, `src/lib/http.js` | `npm start` |
| 39–41 | Batas body dalam byte, media type, parse JSON, satu error handler | `src/lib/http.js`, `src/lib/errors.js`, `src/app.js` | `npm run demo:http`, `npm test` |
| 42–43 | File streaming ke res, timeout/header limits | `src/app.js` | `npm run demo:http` |
| 45–47 | Server audit log dan records JSON; requestId server | `src/store.js`, `src/app.js` | `npm run demo:http` |
| 48–51 | Validasi, masking, error aman, graceful shutdown | `src/app.js`, `src/server.js` | `npm start`, lalu Ctrl+C |
| 52–53 | Batas penggunaan file JSON dan rangkuman | Catatan implementasi di bawah | `npm test` |

Duplex dibahas sebagai konsep PPT: Transform adalah salah satu bentuk Duplex. Contoh ini berfokus pada pipeline file dan HTTP; tidak membuat server TCP tambahan. Angka perbandingan memory pada PPT tidak disalin sebagai klaim hasil di komputer ini.

## Endpoint HTTP

| Method | Path | Hasil |
| --- | --- | --- |
| GET | `/health` | 200 JSON status server |
| POST | `/logs` | 201 setelah audit log berhasil ditulis, mengembalikan requestId |
| GET | `/logs` | 200 stream NDJSON, satu object per baris |
| POST | `/records` | 201 membuat record latihan di JSON melalui write queue |
| GET | `/records` | 200 JSON daftar record yang tersimpan |
| GET | `/accounts/statement?month=2026-11` | 200 download CSV fixture melalui pipeline |

`POST /logs` menerima `action` dari `TRANSFER`, `BALANCE_CHECK`, atau `LOGIN`, serta `accountNo` berupa string 10–16 digit. Field lain diabaikan dan tidak masuk log. Contoh response: `{"requestId":"<UUID buatan server>"}`. Record audit hanya menyimpan UTC time, requestId, action, dan rekening masked seperti `******7890`.

`POST /records` menerima `title` non-kosong, maksimal 100 karakter. Response: `{"data":{"id":"<UUID>","title":"...","createdAt":"..."}}`. Endpoint tambahan ini membuat pola read-modify-write `records.json` pada arsitektur PPT dapat dicoba secara langsung; record adalah catatan latihan, bukan transaksi saldo.

## Mencoba dari PowerShell

Biarkan server berjalan, lalu buka terminal kedua:

```powershell
Invoke-RestMethod http://127.0.0.1:3000/health

Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/logs `
  -ContentType 'application/json' `
  -Body '{"action":"TRANSFER","accountNo":"1234567890"}'

# GET /logs adalah NDJSON, gunakan Content untuk melihat teksnya.
(Invoke-WebRequest http://127.0.0.1:3000/logs).Content

Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/records `
  -ContentType 'application/json' `
  -Body '{"title":"Latihan sesi 26"}'

Invoke-RestMethod http://127.0.0.1:3000/records

Invoke-WebRequest 'http://127.0.0.1:3000/accounts/statement?month=2026-11' `
  -OutFile "$env:TEMP\bni-statement-2026-11.csv"
```

Alternatif tanpa server manual: `npm run demo:http`. Contoh ini membuat server pada port sementara, mencoba endpoint, lalu menutupnya dan membersihkan directory data sementara.

## Hasil demo file dan stream

- **File system:** `output/fs/report.txt` berisi `READY` dan `TRX-001 OK`. Sepuluh task read-modify-write diantrekan dan menghasilkan sepuluh record, tanpa lost update.
- **Buffer:** `José` mempunyai 4 karakter dan 5 byte UTF-8. Decode setiap potongan secara terpisah merusak `é`; `setEncoding('utf8')` atau `Buffer.concat` mempertahankannya.
- **Pipeline mutasi:** fixture berisi 500000, -125000, dan 250000; `output/total.csv` menghasilkan **`TOTAL,625000`**. `highWaterMark: 7` sengaja membuat chunk kecil agar pemisahan baris dan UTF-8 benar-benar diuji.
- **Readline:** mencetak header dan tiga baris mutasi satu per satu.
- **Backpressure:** producer menunggu `drain` lima kali; tahap kedua memakai pipeline untuk flow control otomatis.

Untuk melihat jalur gagal yang disengaja:

```sh
node examples/03-streams.js --invalid
```

Perintah tersebut mencetak `Pipeline dihentikan: INVALID_ROW:3` dan keluar dengan status 1. File temp dibersihkan; laporan valid sebelumnya tetap utuh. Ini adalah hasil yang diharapkan untuk data rusak.

## Keputusan implementasi dan batas penggunaan

Potongan PPT dilengkapi `HttpError`, import, entry point, fixture dan pemanggilan fungsi. Perbaikan berikut menjaga konsepnya ketika dijalankan:

- **File temp unik** memakai PID + UUID. Seluruh operasi read-modify-write dimasukkan ke queue, bukan hanya write terakhir. Queue tetap menerima task baru setelah satu task gagal. Rename tidak diklaim sebagai jaminan durability atau atomic di semua filesystem.
- **Path file** berasal dari `import.meta.dirname`. Pemeriksaan path mencegah keluar directory secara leksikal; root harus terpercaya dan tidak berisi symlink yang dikendalikan user. Endpoint statement lebih ketat: month divalidasi lalu dicocokkan ke mapping file tetap.
- **LineSplitter** memakai `StringDecoder`, mendukung CRLF/LF, melewati baris kosong, melakukan flush baris terakhir tanpa newline, dan membatasi panjang baris. CSV latihan hanya mendukung tiga kolom tanpa quoted comma/newline. Parser CSV penuh diperlukan untuk format CSV umum. Nominal dan akumulasi wajib safe integer Rupiah.
- **HTTP body** dibatasi berdasarkan byte aktual, termasuk request chunked tanpa Content-Length. Iterator tidak langsung menghancurkan request saat melewati batas, sehingga JSON 413 masih dapat dikirim. Media type diperiksa tepat; `application/jsonp` tidak diterima. Hasil parse masih divalidasi agar null, array, dan primitive tidak dianggap object input.
- **Streaming response** membuka file sebelum mengirim header, lalu memakai handle yang sama untuk stat + stream. Stream dibatasi sampai ukuran snapshot agar append audit bersamaan tidak mengirim byte melebihi Content-Length. Error setelah header terkirim menutup response; status baru tidak dipaksakan.
- **Error konsisten** memakai `{"error":{"code":"..."}}`: 400 untuk input/JSON, 404 untuk path/data, 405 beserta `Allow`, 413 untuk body, 414 untuk URL panjang, 415 untuk media type, 500 untuk error internal. Response tidak berisi stack trace atau path lokal.
- **Reliability:** request timeout 15 detik, header timeout 10 detik, header maksimum 16 KiB, keep-alive 5 detik. SIGINT/SIGTERM menghentikan koneksi baru dan memberi waktu request aktif selesai; setelah 10 detik koneksi tersisa ditutup.

Server bind ke localhost dan memakai data dummy. Authentication, authorization, HTTPS dan database belum menjadi topik implementasi sesi ini. File JSON cocok untuk latihan kecil dalam satu process; write queue di memory tidak mengoordinasikan banyak instance dan bukan pengganti database transaction. GET records membaca seluruh JSON ke memory. GET logs men-stream isi log untuk belajar NDJSON; sistem nyata memerlukan pembatasan akses dan retensi. Tidak ada janji throughput atau memory benchmark produksi.

## Pengujian

`npm test` menjalankan **22 pengujian** mencakup traversal, cleanup temp ketika rename gagal, queue pulih dari error, 30 update file bersamaan, UTF-8 terpotong per byte, baris terakhir, nominal CSV rusak/overflow, penghentian pipeline, routing, masking audit, invalid JSON/media type, body besar dengan dan tanpa Content-Length, Content-Length UTF-8, persistensi restart, 20 POST bersamaan, download CSV, dan error internal aman.

## Referensi API

- [File system](https://nodejs.org/api/fs.html), [Path](https://nodejs.org/api/path.html)
- [Buffer](https://nodejs.org/api/buffer.html), [String decoder](https://nodejs.org/api/string_decoder.html)
- [Stream dan pipeline](https://nodejs.org/api/stream.html), [Readline](https://nodejs.org/api/readline.html)
- [HTTP](https://nodejs.org/api/http.html)
