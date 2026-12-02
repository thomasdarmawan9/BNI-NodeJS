import { promisify } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import { readJsonCallback } from '../src/lib/read-json.js';
import { formatRupiah } from '../src/lib/format.js';

const file = new URL('../fixtures/limits.json', import.meta.url);
const readJson = promisify(readJsonCallback);
await new Promise((resolve, reject) => readJsonCallback(file, (error, data) => {
  if (error) return reject(error);
  console.log('Error-first callback:', data);
  resolve();
}));

await readJson(file)
  .then((data) => formatRupiah(data.transferLimit))
  .then((formatted) => console.log('Promise chain:', formatted))
  .finally(() => console.log('finally: tahap cleanup'));

try { await readJson(new URL('../fixtures/tidak-ada.json', import.meta.url)); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  console.log('Operational error ditangani:', error.code);
}

const getBalance = () => wait(25, 1_000_000);
const getHistory = () => wait(35, ['TRX-001']);
let started = performance.now();
const balance = await getBalance();
const history = await getHistory();
console.log('Sequential:', balance, history, `${Math.round(performance.now() - started)} ms`);
started = performance.now();
console.log('Concurrent:', await Promise.all([getBalance(), getHistory()]),
  `${Math.round(performance.now() - started)} ms`);

console.log('allSettled:', await Promise.allSettled([
  wait(5, 'email terkirim'), Promise.reject(new Error('SMS gagal (simulasi)')),
]));
console.log('race:', await Promise.race([wait(10, 'pertama settled'), wait(20, 'lainnya')]));
console.log('any:', await Promise.any([Promise.reject(new Error('cadangan A gagal')), wait(5, 'B berhasil')]));

const sequence = [];
const pending = [];
[1, 2].forEach((id) => { // sengaja menunjukkan done terlalu cepat, sambil tetap menangani semua Promise.
  pending.push(wait(5).then(() => sequence.push(id)));
});
console.log('forEach langsung lanjut:', sequence);
await Promise.all(pending);
for (const id of [1, 2]) { await wait(5); console.log('for...of selesai:', id); }
