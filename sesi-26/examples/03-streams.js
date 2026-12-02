import path from 'node:path';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { ROOT, FIXTURES } from '../src/config.js';
import { LineSplitter } from '../src/lib/line-splitter.js';
import { totalMutasi } from '../src/lib/csv.js';

const output = path.join(ROOT, 'output');
await mkdir(output, { recursive: true });
const file = path.join(output, 'total.csv');
const tmp = `${file}.tmp`;
// --invalid menunjukkan pipeline berhenti dan hasil parsial tidak dipublikasikan.
const fixture = process.argv.includes('--invalid') ? 'invalid.csv' : 'statement-2026-11.csv';
try {
  await pipeline(
    createReadStream(path.join(FIXTURES, fixture), { highWaterMark: 7 }),
    new LineSplitter(), totalMutasi, createWriteStream(tmp),
  );
  await rename(tmp, file);
  console.log((await readFile(file, 'utf8')).trim());
  console.log('Output:', file);
} catch (error) {
  console.error('Pipeline dihentikan:', error.message);
  process.exitCode = 1;
} finally { await rm(tmp, { force: true }); }
