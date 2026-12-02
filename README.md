# BNI NodeJS — Sesi 25–36

Kode praktik BNI ODP IT Developer 2026. Setiap sesi mempunyai folder, contoh, data latihan, dan panduan sendiri agar dapat dipelajari serta dijalankan secara terpisah.

Sumber materi: [folder PPT Google Drive](https://drive.google.com/drive/folders/1Z6-07vcfyeXSMbtfMEkhjzzi99oCWM91). Repositori ini berisi implementasi latihan; file PPT asli tidak disalin ke repo.

## Mulai di VS Code

1. Buka folder proyek ini melalui **File → Open Folder**.
2. Pastikan Node.js **24 atau lebih baru** tersedia: `node --version`.
3. Buka **Terminal → New Terminal** dan jalankan perintah berikut dari folder proyek.

```sh
# Simulasi transfer + EventEmitter, selesai otomatis
npm run start:25

# HTTP server, tetap berjalan sampai Ctrl+C
npm run start:26
```

Saat server berjalan, buka [http://127.0.0.1:3000/health](http://127.0.0.1:3000/health). Untuk mencoba endpoint lain lihat [panduan sesi 26](sesi-26/README.md).

Alternatif: buka **Run and Debug**, pilih **Sesi 25 - Simulasi Transfer** atau **Sesi 26 - HTTP Server**, lalu tekan **F5**. Tidak perlu extension tambahan selain dukungan Node.js bawaan VS Code.

Semua kode memakai module bawaan Node.js. **Tidak perlu `npm install`, database, API key, atau koneksi internet untuk menjalankan demo dan test.** File `.env` opsional; nilai default sudah tersedia. Pesan `.env not found. Continuing without it.` adalah informasi dari Node.js dan tidak menggagalkan program.

## Demo dan pengujian

```sh
# Jalankan seluruh contoh kedua sesi; server sementara akan berhenti sendiri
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
| 27 | Express.js Fundamentals & Routing | Belum diimplementasikan |
| 28 | Express Middleware & Request Handling | Belum diimplementasikan |
| 29 | REST API & MVC Architecture | Belum diimplementasikan |
| 30 | Oracle Database Integration with Node.js | Belum diimplementasikan |
| 31 | Oracle REST API with Express & Direct SQL | Belum diimplementasikan |
| 32 | Sequelize ORM & Data Relations | Belum diimplementasikan |
| 33 | Oracle REST API with Sequelize ORM | Belum diimplementasikan |
| 34 | JWT Authentication & Secure API | Belum diimplementasikan |
| 35 | Docker Containerization & API Testing | Belum diimplementasikan |
| 36 | CI-CD, Deployment & Backend Review | Belum diimplementasikan |

Folder sesi 27–36 ditambahkan ketika implementasinya dibuat. Judul dalam tabel mengikuti daftar file pada Drive; isi yang dianalisis pada tahap ini adalah **62 slide sesi 25** dan **55 slide sesi 26**.

## Penyesuaian terhadap PPT

PPT menyebut Node.js 26 LTS pada prasyarat, sedangkan contoh `engines` sesi 25 memakai `>=24`. Kode memakai API yang tersedia mulai Node.js 24 dan telah dijalankan lokal di **Windows pada Node.js v24.21.0 dan v26.14.0**; perintah npm diuji dengan npm 11.19.0. Kedua versi juga dicantumkan pada matriks CI Windows/Linux; status kelulusannya dilihat dari hasil Actions, bukan diasumsikan dari tes lokal.

Potongan PPT dilengkapi dengan import, konfigurasi, fixture, pemanggilan fungsi, penanganan error, dan cleanup agar bisa dijalankan. `validateAmount`, formatter Rupiah, kode penolakan, pola event, route `/logs`, format error, serta pipeline total mutasi mengikuti konsep PPT. Pemetaan nomor slide, file, perintah, dan hasil tersedia di README setiap sesi.

Semua rekening dan transaksi adalah data latihan. Simulasi sesi 25 tidak melakukan debit/kredit. Penyimpanan JSON dan audit log sesi 26 adalah contoh untuk satu process; transaksi finansial nyata memerlukan database transaction, kontrol akses, dan infrastruktur audit yang sesuai.

## Kontribusi sesi berikutnya

Gunakan folder `sesi-27`, `sesi-28`, dan seterusnya, masing-masing dengan `package.json` dan README. Gunakan prefix branch `feat/`, `fix/`, atau `docs/` sesuai perubahan. Tambahkan pengujian yang memeriksa perilaku sesi baru dan perbarui daftar sesi di atas.
