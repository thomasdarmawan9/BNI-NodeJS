import { createServer } from 'node:http';
import { once } from 'node:events';

// Service lokal membuat latihan timeout dapat berjalan tanpa internet.
const server = createServer((req, res) => {
  const reply = () => {
    res.writeHead(req.url === '/error' ? 503 : 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ rate: 16_000 }));
  };
  if (req.url !== '/slow') return reply();
  const timer = setTimeout(reply, 500);
  res.on('close', () => clearTimeout(timer));
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;

async function checkRate(path, timeout = 2_000) {
  try {
    const response = await fetch(base + path, { signal: AbortSignal.timeout(timeout) });
    if (!response.ok) throw new Error(`HTTP_${response.status}`);
    return await response.json();
  } catch (error) {
    if (error.name === 'TimeoutError') return null;
    throw error;
  }
}

try {
  console.log('Sukses:', await checkRate('/ok'));
  console.log('Timeout mengembalikan null:', await checkRate('/slow', 50));
  try { await checkRate('/error'); }
  catch (error) { console.log('fetch 503 wajib dicek manual:', error.message); }
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
