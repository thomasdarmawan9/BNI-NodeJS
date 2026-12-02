# BNI NodeJS — Sesi 25–36

Kode praktik BNI ODP IT Developer 2026. Setiap sesi mempunyai folder, contoh, data latihan, dan panduan sendiri agar dapat dipelajari serta dijalankan secara terpisah.

Sumber materi: [folder PPT Google Drive](https://drive.google.com/drive/folders/1Z6-07vcfyeXSMbtfMEkhjzzi99oCWM91). Repositori ini berisi implementasi latihan; file PPT asli tidak disalin ke repo.

## Mulai di VS Code

1. Buka folder proyek ini melalui **File → Open Folder**.
2. Pastikan Node.js **24 atau lebih baru** tersedia: `node --version`.
3. Buka **Terminal → New Terminal**. Pasang dependency sesi 27–28 sekali setelah clone, lalu jalankan sesi yang diinginkan.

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
```

Jalankan setiap server di terminal terpisah, atau hentikan dengan **Ctrl+C** sebelum mengganti sesi. Sesi 26 tersedia di [port 3000](http://127.0.0.1:3000/health), sesi 27 di [port 3027](http://127.0.0.1:3027), dan sesi 28 di [port 3028](http://127.0.0.1:3028). Panduan endpoint ada di README setiap sesi.

Alternatif: setelah setup, buka **Run and Debug**, pilih sesi 25, 26, 27, atau 28, lalu tekan **F5**. Tidak perlu extension tambahan selain dukungan Node.js bawaan VS Code. Folder sesi 27 dan 28 juga mempunyai konfigurasi F5 sendiri bila dibuka langsung sebagai workspace.

Sesi 25–26 memakai module bawaan Node.js dan tidak memerlukan install package. Sesi 27 memakai **Express 5 + EJS**, dan sesi 28 memakai **Express 5 + Helmet**; `npm run setup` memasangnya lewat lockfile masing-masing. Internet hanya diperlukan untuk pemasangan package. Setelah itu seluruh demo dan test berjalan lokal, tanpa database atau API key. File `.env` opsional; nilai default tersedia. Pesan `.env not found. Continuing without it.` tidak menggagalkan program.

## Demo dan pengujian

```sh
# Jalankan seluruh contoh sesi 25–28; server sementara berhenti sendiri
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
| 29 | REST API & MVC Architecture | Belum diimplementasikan |
| 30 | Oracle Database Integration with Node.js | Belum diimplementasikan |
| 31 | Oracle REST API with Express & Direct SQL | Belum diimplementasikan |
| 32 | Sequelize ORM & Data Relations | Belum diimplementasikan |
| 33 | Oracle REST API with Sequelize ORM | Belum diimplementasikan |
| 34 | JWT Authentication & Secure API | Belum diimplementasikan |
| 35 | Docker Containerization & API Testing | Belum diimplementasikan |
| 36 | CI-CD, Deployment & Backend Review | Belum diimplementasikan |

Folder sesi 29–36 ditambahkan ketika implementasinya dibuat. Judul mengikuti daftar file pada Drive. Materi yang telah dianalisis: **62 slide sesi 25**, **55 slide sesi 26**, **54 slide sesi 27**, dan **50 slide sesi 28**.

## Penyesuaian terhadap PPT

PPT menyebut Node.js 26 LTS pada prasyarat, sedangkan contoh `engines` sesi 25 memakai `>=24`. Kode memakai API yang tersedia mulai Node.js 24 dan telah dijalankan lokal di **Windows pada Node.js v24.21.0 dan v26.14.0**; perintah npm diuji dengan npm 11.19.0. Kedua versi juga dicantumkan pada matriks CI Windows/Linux; status kelulusannya dilihat dari hasil Actions, bukan diasumsikan dari tes lokal.

Potongan PPT dilengkapi dengan import, konfigurasi, fixture, pemanggilan fungsi, penanganan error, dan cleanup agar bisa dijalankan. `validateAmount`, formatter Rupiah, kode penolakan, pola event, route `/logs`, format error, serta pipeline total mutasi mengikuti konsep PPT. Pemetaan nomor slide, file, perintah, dan hasil tersedia di README setiap sesi.

Semua rekening dan transaksi adalah data latihan. Simulasi sesi 25 dan 28 tidak melakukan debit/kredit. Sesi 27–28 memakai repository di memory yang kembali ke data awal ketika server restart. Header channel sesi 28 hanya contoh middleware factory dan bukan authentication. Transaksi finansial nyata memerlukan database transaction, kontrol akses, dan infrastruktur audit yang sesuai.

## Kontribusi sesi berikutnya

Gunakan folder `sesi-29`, `sesi-30`, dan seterusnya, masing-masing dengan `package.json` dan README. Gunakan prefix branch `feat/`, `fix/`, atau `docs/` sesuai perubahan. Tambahkan setup dependency bila diperlukan, pengujian sesi baru, dan perbarui daftar sesi di atas.
