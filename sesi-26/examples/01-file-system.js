import path from 'node:path';
import { mkdir, readFile, writeFile, appendFile } from 'node:fs/promises';
import { ROOT } from '../src/config.js';
import { safePath, saveJson, createWriteQueue } from '../src/lib/files.js';

const output = path.join(ROOT, 'output', 'fs');
await mkdir(output, { recursive: true });
const report = safePath(output, 'report.txt');
await writeFile(report, 'READY\n', 'utf8');
await appendFile(report, 'TRX-001 OK\n', 'utf8');
console.log('Baca teks:', await readFile(report, 'utf8'));
console.log('Tanpa encoding menghasilkan Buffer:', Buffer.isBuffer(await readFile(report)));
try { safePath(output, '../../.env'); }
catch (error) { console.log('Path ditolak:', error.message); }
try { await readFile(safePath(output, 'tidak-ada.txt')); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  console.log('File tidak ditemukan:', error.code);
}

const file = safePath(output, 'records-demo.json');
await saveJson(file, []);
const enqueue = createWriteQueue();
await Promise.all(Array.from({ length: 10 }, (_, id) => enqueue(async () => {
  const records = JSON.parse(await readFile(file, 'utf8'));
  records.push({ id });
  await saveJson(file, records);
})));
console.log('10 update concurrent masuk antrean; jumlah akhir:', JSON.parse(await readFile(file, 'utf8')).length);
