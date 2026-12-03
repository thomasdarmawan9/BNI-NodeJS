# Runbook rollback

Sebelum rilis, catat commit SHA, image digest/ID, deployment ID, waktu, penguji, reviewer, dan hasil pipeline. Pilih akun CUSTOMER uji dengan satu rekening sintetis. Jangan mengisi password/token di catatan rilis.

Rollback bila smoke test gagal, error rate/latency meningkat, atau integritas transaksi diragukan. Hentikan promosi traffic dan minta pemilik layanan menilai dampak. Simpan log dengan request ID, tanpa token/password.

Di Railway, pilih deployment sehat sebelumnya dan gunakan rollback selama image masih tersedia sesuai paket. Jika image sudah kedaluwarsa, redeploy source commit yang tercatat dengan lockfile/base image yang sama. Jalankan smoke test lagi terhadap URL yang sama.

Rollback aplikasi tidak mengembalikan skema atau data. Gunakan expand/contract: tambah kolom kompatibel, deploy pembaca/penulis yang kompatibel, migrasikan data secara terukur, hapus kolom lama setelah versi lama tidak digunakan. Jangan menjalankan db:setup/db:users atau DROP TABLE pada production sebagai langkah rollback.

Contoh strategi: recreate untuk lab, rolling untuk beberapa instance yang kompatibel, blue-green/canary bila tersedia routing dan monitoring, feature flag untuk aktivasi bertahap. Pilihan ini membutuhkan konfigurasi platform dan kapasitas; contoh ini tidak mengklaim mengaktifkan semuanya.

Template bukti rilis: commit, hasil lint/test/coverage/audit/build, hasil smoke, target environment, DB migration kompatibel, deployment sebelumnya, penanggung jawab, keputusan lanjut/rollback.
