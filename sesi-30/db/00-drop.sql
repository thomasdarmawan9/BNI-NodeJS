-- Hanya dijalankan lewat db-reset.js dengan konfirmasi nama schema.
DROP TABLE IF EXISTS transactions PURGE;
DROP TABLE IF EXISTS accounts PURGE;
DROP TABLE IF EXISTS customers PURGE;
DROP TABLE IF EXISTS branches PURGE;
