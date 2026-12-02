import path from 'node:path';
import { createInterface } from 'node:readline';
import { createReadStream } from 'node:fs';
import { FIXTURES } from '../src/config.js';

const input = createReadStream(path.join(FIXTURES, 'statement-2026-11.csv'));
const rl = createInterface({ input, crlfDelay: Infinity });
// Error sumber perlu handler sendiri; tutup readline agar loop tidak menggantung.
let inputError;
input.on('error', (error) => { inputError = error; rl.close(); });
try {
  for await (const line of rl) console.log('Baris:', line);
  if (inputError) throw inputError;
} finally { rl.close(); input.destroy(); }
