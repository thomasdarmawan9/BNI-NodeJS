import { pbkdf2 } from 'node:crypto';
import { promisify } from 'node:util';

console.log('Runtime:', process.version);
console.log('V8:', process.versions.v8, 'libuv:', process.versions.uv);
console.log('Platform:', process.platform, 'window:', typeof window);
console.log('Memory (byte):', process.memoryUsage());
console.log('UV_THREADPOOL_SIZE:', process.env.UV_THREADPOOL_SIZE ?? 'default 4');

// pbkdf2 async memakai thread pool libuv; angka ini hanya beban demo, bukan parameter keamanan.
const hash = promisify(pbkdf2);
const jobs = Array.from({ length: 6 }, (_, i) =>
  hash('demo-input', 'demo-salt', 10_000, 16, 'sha256')
    .then(() => console.log(`Job thread pool ${i + 1} selesai`)));
console.log('Main thread tetap dapat mengeksekusi baris ini');
await Promise.all(jobs);
