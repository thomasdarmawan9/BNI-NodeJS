# Boundary layanan dan keandalan

Identity memiliki user/token; Customer memiliki profil; Account memiliki saldo, transfer dan mutasi. Di proyek latihan ini modul tersebut masih satu deployment agar fokus pada testing dan packaging. Pemecahan service baru layak dilakukan ketika data ownership, kebutuhan scaling dan organisasi tim sudah jelas.

Gateway → Identity / Customer / Account. Jika dipisah, masing-masing memiliki database dan kontrak sendiri. Hindari dua service menulis tabel saldo yang sama. Debit/kredit/mutasi tetap satu Account transaction.

HTTP sinkron cocok untuk status rekening yang dibutuhkan langsung. Message asinkron cocok untuk notifikasi yang boleh tertunda. Setiap network call harus punya timeout; GET pada contoh client dapat di-retry terbatas dengan backoff/jitter. Timeout transfer berarti hasil belum diketahui, sehingga retry harus memakai idempotency key yang sama.

Circuit breaker menghentikan panggilan sementara setelah threshold kegagalan dan mengizinkan satu probe setelah cooldown. Correlation ID diteruskan pada header; produksi membutuhkan tracing dan metrics terkelola.

Transaksi lintas database tidak menjadi atomik hanya karena dibungkus Promise.all. Saga memakai transaksi lokal dan compensating action; outbox menulis event bersama data dalam transaksi yang sama, lalu publisher mengirim ulang dengan deduplikasi. Rekonsiliasi tetap diperlukan. Contoh ini tidak memasang broker atau menerapkan saga palsu pada debit/kredit.
