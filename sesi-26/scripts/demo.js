import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
for (const file of [
  'examples/01-file-system.js', 'examples/02-buffer.js', 'examples/03-streams.js',
  'examples/04-readline.js', 'examples/05-backpressure.js', 'examples/06-http-client.js',
]) {
  console.log(`\n=== ${file} ===`);
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [file], { cwd: root, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', resolve);
  });
  if (code !== 0) { process.exitCode = code ?? 1; break; }
}
