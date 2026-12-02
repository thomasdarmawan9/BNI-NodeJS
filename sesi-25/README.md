# Sesi 25 — Node.js Runtime, Modules & Events

Implementasi dan analisis [PPT sesi 25, 62 slide](https://docs.google.com/presentation/d/1dEYH9zjQlH1uTE1qHADBJ5lR9nCLVwfJCD6XsXNRJrQ/edit). Fokusnya adalah memahami runtime dan membuat module reusable, lalu menggabungkan validasi dengan EventEmitter dalam simulasi transfer.

## Menjalankan

Dari folder proyek:

```sh
cd sesi-25
npm start
npm run demo
npm test
```

`npm start` menjalankan simulasi sekali, mencetak hasil, lalu selesai. Node.js 24+ diperlukan; tidak ada dependency eksternal. Untuk konfigurasi opsional di PowerShell:

```powershell
Copy-Item .env.example .env
# Ubah TRANSFER_LIMIT di .env, kemudian:
npm start
```

Tanpa `.env`, limit latihan adalah **Rp25.000.000**. Nilai yang diberikan tetapi tidak valid membuat startup gagal, sesuai prinsip fail fast pada PPT. Jika limit diubah, hasil validasi contoh dapat ikut berubah.

## Analisis dan pemetaan ke PPT

| Slide | Pembahasan dan tujuan praktik | File | Perintah di folder sesi-25 |
| --- | --- | --- | --- |
| 6–14 | Arsitektur V8/libuv, OS, thread pool, concurrency I/O | `examples/01-runtime.js` | `npm run demo:runtime` |
| 15–18 | Fase event loop, microtask, nextTick, urutan A–E | `examples/02-event-loop.mjs`, `03-nexttick.cjs`, `03-nexttick.mjs` | `npm run demo:event-loop`, `npm run demo:nexttick:cjs`, `npm run demo:nexttick:esm` |
| 19–20 | CPU blocking dan memberi giliran lewat batching | `examples/04-blocking.js` | `npm run demo:blocking` |
| 22–31 | CJS/ESM, cache, named/default export, live binding, JSON import, interop | `examples/05-modules.js`, `examples/modules/` | `npm run demo:modules` |
| 32–34 | Utility validasi nominal, format Rupiah, masking, pure function | `src/lib/validation.js`, `src/lib/format.js` | `npm run demo:modules` |
| 35 | Environment selalu string dan fail fast | `src/config.js`, `.env.example` | `npm start` |
| 37–43 | Error-first callback, Promise chain, await, sequential/concurrent, combinator, forEach | `src/lib/read-json.js`, `examples/06-async.js` | `npm run demo:async` |
| 44–45 | Timeout, status HTTP gagal, operational error | `examples/07-timeout.js`, `06-async.js` | `npm run demo:timeout` |
| 47–54 | on/once/off/prependListener, synchronous emit, async rejection, listener cleanup | `examples/08-events.js` | `npm run demo:events` |
| 55–56 | Service dengan bus yang di-inject, subscriber audit/notifikasi dan summary | `src/services/transfer.js`, `src/app.js` | `npm start` |
| 57–60 | Keterbatasan event in-memory dan rangkuman praktik | Catatan di bawah dan komentar kode | `npm test` |

Slide pembuka, agenda, pemisah bab, referensi dan penutup tidak memerlukan program terpisah. Penjelasan arsitektur diwujudkan sebagai observasi runtime dan demo, bukan implementasi ulang V8/libuv.

## Urutan praktik dan hasil

1. **Runtime.** Lihat versi Node, V8, libuv, memory dan platform. Enam job `pbkdf2` async menunjukkan main thread tetap lanjut. Urutan job bergantung scheduler. Parameter hashing di sini hanya beban demo.
2. **Event loop.** Output yang difilter untuk A–E selalu `A → B → C → D → E`. Callback I/O juga mencetak `I/O: immediate` sebelum `I/O: timer`; posisinya terhadap A–E tidak dijadikan janji. Di CJS, nextTick mendahului Promise. Demo ESM memakai `await Promise.resolve()` pada top-level agar kode penjadwalan berjalan di konteks microtask: Promise dan queueMicrotask kemudian mendahului nextTick. Contoh sengaja dipisah ekstensi agar perbedaan konteks terlihat.
3. **Blocking.** Timer tidak sempat berjalan selama loop sinkron. Versi batch memakai `await setImmediate()` untuk memberi giliran event loop. Jumlah tick/durasi adalah pengamatan, bukan benchmark atau angka tetap.
4. **Module.** Dua `require` mendapatkan object yang sama; ESM counter mencetak `1`, property counter CJS tetap `0`, sedangkan getter CJS mencetak `1`. Ini memperjelas bahwa snapshot berasal dari desain object export contoh PPT; CJS tetap bisa mengekspor state yang berubah. Konversi minor unit ada sebagai contoh named export; service transfer tetap memakai integer Rupiah.
5. **Async.** Callback menangani error baca dan parse JSON. Chain mengembalikan value ke langkah berikutnya. Contoh menunjukkan `all`, `allSettled`, `race`, `any`, serta loop yang benar-benar menunggu. Semua Promise contoh ditangani, termasuk saat mendemonstrasikan forEach yang langsung lanjut.
6. **Timeout.** Server HTTP sementara membuat jalur sukses, timeout, dan HTTP 503 dapat dicoba tanpa layanan luar. Timeout mengembalikan `null` sebagai hasil demonstrasi PPT; nilainya tidak dipakai untuk keputusan transaksi. Server ditutup setelah demo selesai.
7. **Events.** `emit()` menjalankan listener sinkron sesuai urutan. `once` dilepas otomatis, `off` memakai reference function yang sama. `captureRejections` meneruskan kegagalan listener async ke listener `error`. `emit()` tetap tidak menunggu listener async selesai.

## Hasil simulasi transfer

**Catatan hasil verifikasi slide 17:** pada CI Windows dengan Node.js 26.14.0, file `.mjs` pendek tanpa top-level await teramati menjalankan nextTick sebelum Promise, berbeda dari generalisasi pada PPT dan hasil Node.js 24. Karena itu demo membuat konteks microtask eksplisit dengan top-level await, alih-alih mengasumsikan urutan hanya dari ekstensi file. Urutan dependency aplikasi sebaiknya dinyatakan lewat `await` atau Promise chain.

Dengan konfigurasi default:

```text
AUDIT TRX-001 Rp 500.000 -> ******7890
NOTIF TRX-001: berhasil (simulasi)
Listener once: sukses pertama saja
REJECT TRX-002 NOT_POSITIVE
REJECT TRX-003 NOT_INTEGER
REJECT TRX-004 OVER_LIMIT
Summary: { success: 1, rejected: 3, errors: 0 }
```

Formatter `Intl` dapat memakai non-breaking space antara `Rp` dan angka. Input string, pecahan, NaN, Infinity, dan integer di luar batas aman mendapat `NOT_INTEGER`; nol/negatif mendapat `NOT_POSITIVE`; nominal melewati limit mendapat `OVER_LIMIT`.

Service ini memvalidasi nominal dan menerbitkan event; tidak menyimpan saldo atau memindahkan uang. EventEmitter hanya berlaku dalam satu process, tanpa durability, retry, atau jaminan delivery. Debit/kredit nyata tidak boleh bergantung pada event tersebut. Listener audit/notifikasi didaftarkan sekali saat startup agar tidak bertambah pada setiap transaksi.

## Pengujian

`npm test` menjalankan **13 pengujian** untuk batas nominal, konfigurasi, masking, event success/rejected, payload rusak, rejection listener async, error callback, urutan event loop, CJS/ESM, dan timeout. Test urutan dijalankan sebagai process terpisah agar konteks CJS dan ESM dengan top-level await sesuai demo.

## Referensi API

- [Event loop Node.js](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [CommonJS](https://nodejs.org/api/modules.html), [ES Modules](https://nodejs.org/api/esm.html)
- [Events](https://nodejs.org/api/events.html), [Process](https://nodejs.org/api/process.html)
