import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const files = [
  'examples/01-runtime.js', 'examples/02-event-loop.mjs',
  'examples/03-nexttick.cjs', 'examples/03-nexttick.mjs',
  'examples/04-blocking.js', 'examples/05-modules.js',
  'examples/06-async.js', 'examples/07-timeout.js',
  'examples/08-events.js', 'src/app.js',
];
for (const file of files) {
  console.log(`\n=== ${file} ===`);
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--env-file-if-exists=.env', file], { cwd: root, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', resolve);
  });
  if (code !== 0) { process.exitCode = code ?? 1; break; }
}
