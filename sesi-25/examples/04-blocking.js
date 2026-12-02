import { setImmediate as jeda } from 'node:timers/promises';

function work(count) {
  let total = 0;
  for (let i = 0; i < count; i++) total += i % 100;
  return total;
}

const count = 2_000_000;
let blockingTimerRan = false;
const blocked = new Promise((resolve) => setTimeout(() => {
  blockingTimerRan = true;
  console.log('Timer baru mendapat giliran setelah loop blocking selesai');
  resolve();
}, 0));
console.log('Hasil blocking:', work(count), 'timer sudah jalan:', blockingTimerRan);
await blocked;

let total = 0;
let ticks = 0;
const timer = setInterval(() => ticks++, 1);
try {
  for (let i = 0; i < 20; i++) {
    total += work(count / 20);
    await jeda(); // PPT slide 19: beri giliran I/O di antara batch.
  }
} finally { clearInterval(timer); }
console.log('Hasil batch:', total, 'giliran interval:', ticks);
console.log('Jumlah tick bergantung mesin; batching tidak menjamin CPU selesai lebih cepat.');
