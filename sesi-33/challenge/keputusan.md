# Bukti manual lab sesi 33 (20 poin)

M1 (8): jalankan npm run compare dan DB_LOG_SQL=true pada server ORM. Simpan hasil tabel serta contoh COUNT dan OFFSET/FETCH yang dicetak. Jumlah baris dihitung dari file saat perintah dijalankan, bukan memakai angka screenshot PPT.

M2 (6): koleksi bruno/Core disalin utuh dari sesi 31. Jalankan dengan environment local dan local-orm terhadap schema seed yang sama. Wrapper test:bruno menjalankan 26 request inti dan 6 lab dua kali. Perbandingan 22 skenario menormalkan hanya field yang dihasilkan saat write: ID/CIF/waktu nasabah baru, ref/waktu transfer. Sebelas endpoint baca dibandingkan tanpa normalisasi.

M3 (6): CRUD/relasi dipindah ke model Sequelize agar field, alias, dan pagination terpusat. Laporan agregasi tetap raw SQL + bind melalui Sequelize supaya tipe uang dan SQL agregasi dapat dikendalikan. SQL lama disimpan sebagai baseline dengan satu pilihan DATA_LAYER per proses.

Demo offline membandingkan baseline memory SQL dengan Sequelize SQLite. Pembuktian SQL Oracle vs ORM Oracle memakai compare:oracle pada database lab, bukan memakai hasil offline.
