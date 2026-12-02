import { readFile } from 'node:fs';

// PPT slide 18: urutan pasti A, B, C, D, E.
console.log('A: sync');
setTimeout(() => console.log('E: timer'), 0);
Promise.resolve().then(() => console.log('C: promise'));
queueMicrotask(() => console.log('D: microtask'));
console.log('B: sync selesai');

// PPT slide 16: di callback I/O, immediate berjalan sebelum timer.
readFile(new URL('../fixtures/limits.json', import.meta.url), (error) => {
  if (error) { console.error(error.code); process.exitCode = 1; return; }
  setTimeout(() => console.log('I/O: timer'), 0);
  setImmediate(() => console.log('I/O: immediate'));
});
