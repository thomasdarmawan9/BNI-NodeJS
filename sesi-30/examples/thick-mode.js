import oracledb from 'oracledb';

console.log('Sebelum, Thin:', oracledb.thin);
if (!process.env.ORACLE_CLIENT_LIB_DIR) {
  console.log('Demo opsional instruktur: isi ORACLE_CLIENT_LIB_DIR jika Instant Client tersedia. Lab utama tetap Thin.');
} else {
  oracledb.initOracleClient({ libDir: process.env.ORACLE_CLIENT_LIB_DIR });
  console.log('Sesudah, Thin:', oracledb.thin);
}
