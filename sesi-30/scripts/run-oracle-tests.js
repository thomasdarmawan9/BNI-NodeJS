import { spawn } from 'node:child_process';

const child = spawn(process.execPath, ['--test', 'integration/oracle.test.js', 'challenge/alp.test.js'], {
  stdio: 'inherit', env: { ...process.env, ORACLE_INTEGRATION: '1' },
});
child.once('error', (error) => { console.error(error.message); process.exitCode = 1; });
child.once('close', (code) => { process.exitCode = code ?? 1; });
