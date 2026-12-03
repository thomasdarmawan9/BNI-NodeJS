# Menyiapkan deployment Railway

1. Gunakan project/environment Railway milik sendiri dan Oracle eksternal yang dapat dijangkau platform. Railway tidak menyediakan Oracle sebagai database bawaan contoh ini. Pilih region/akses jaringan sesuai kebutuhan. Harga/limit mengikuti paket pada saat digunakan.
2. Service source: repository thomasdarmawan9/BNI-NodeJS, branch main, root directory /sesi-36. Dockerfile ada di root service tersebut. Aktifkan Wait for CI agar deployment menunggu pemeriksaan GitHub.
3. Isi variable platform: NODE_ENV=production, APP_MODE=oracle, HOST=0.0.0.0, DB_USER, DB_PASSWORD, DB_CONNECT_STRING, JWT_SECRET acak, CORS_ORIGINS. PORT diisi platform. Jika memakai mTLS, tambahkan DB_WALLET_PEM_BASE64 dan DB_WALLET_PASSWORD melalui secret/sealed variable.
4. Schema/auth user harus disiapkan pada database yang dituju melalui proses migration/provisioning yang ditinjau. Jangan menjalankan seed/reset lab atau membuat akun demo publik pada production.
5. Healthcheck path /health, timeout 120 detik; draining 15 detik. Domain HTTPS dibuat melalui Railway; URL yang digunakan kemudian diisi pada OpenAPI/platform sesuai environment.
6. Deploy hanya setelah config/DB/CI siap. Jalankan smoke menggunakan akun CUSTOMER uji dan catat commit/deployment ID. Health Railway saat deploy bukan uptime monitoring berkelanjutan.
7. Tinjau log, latency/error-rate dan rencana rollback. Satu replica dipilih karena limiter masih memory; multi-instance memerlukan store limiter bersama.

## IaC yang tersedia

File .railway/railway.ts telah dievaluasi lokal dengan railway 3.20.3. Tidak menyimpan ID account, token, wallet, atau password. Named partial bni-nodejs-api membatasi ownership pada service ini. preserve() mengharapkan variable sudah diisi di Railway; tidak membuat nilai secret baru.

Install Railway CLI versi yang mendukung IaC, login dan link ke target milik sendiri, lalu:

~~~sh
railway config plan --file .railway/railway.ts
~~~

Periksa perubahan secara konkret. Hanya setelah target dan plan benar, gunakan config apply melalui CLI dan lakukan deployment. Perintah apply bukan bagian otomatis dari repo ini. Jangan memakai --include-variables ketika pull config ke source karena dapat menulis secret non-sealed.

Dokumentasi terbaru yang dijadikan acuan: railway.json/toml adalah konfigurasi legacy, tidak dapat diaktifkan untuk service baru dan memiliki cutoff yang disebut pada dokumentasi resmi. Bila organisasi masih memakai legacy service, lakukan migrasi mengikuti panduan Railway; jangan menyalin file legacy ke service baru.

## Manual smoke di GitHub

Buat GitHub environment production dan atur approval sesuai kebijakan. Variables: SMOKE_BASE_URL (domain HTTPS), SMOKE_ACCOUNT_ID. Secrets terpisah: SMOKE_USERNAME dan SMOKE_PASSWORD.

Jalankan workflow Manual production smoke dari Actions setelah deployment. Workflow tidak melakukan deploy, tidak mengubah konfigurasi Railway, dan tidak memindahkan saldo. Jangan gunakan akun admin untuk smoke.
