import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { open } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { FIXTURES } from './config.js';
import { createStore } from './store.js';
import { HttpError } from './lib/errors.js';
import { isObject, readJson, sendJson, sendError } from './lib/http.js';

// Mapping tetap: parameter HTTP tidak pernah menjadi path filesystem.
const statements = new Map([['2026-11', path.join(FIXTURES, 'statement-2026-11.csv')]]);
const allowedActions = new Set(['TRANSFER', 'BALANCE_CHECK', 'LOGIN']);

async function streamFile(res, file, type, filename) {
  // Buka file sebelum header dikirim. File yang sama digunakan untuk stat + stream.
  const handle = await open(file, 'r');
  try {
    const info = await handle.stat();
    res.writeHead(200, {
      'Content-Type': type, 'Content-Length': info.size,
      'X-Content-Type-Options': 'nosniff',
      ...(filename ? { 'Content-Disposition': `attachment; filename="${filename}"` } : {}),
    });
    if (info.size === 0) { res.end(); return; }
    // Snapshot ukuran: append log bersamaan tidak boleh melampaui Content-Length.
    await pipeline(handle.createReadStream({ autoClose: false, start: 0, end: info.size - 1 }), res);
  } finally { await handle.close(); }
}

export async function createApp({ dataDir, maxBodyBytes = 10_000, logger = console }) {
  const store = await createStore(dataDir);
  const routes = {
    'GET /health': async (req, res) => sendJson(res, 200, { status: 'ok', session: 26 }),
    'GET /logs': async (req, res) => streamFile(res, store.auditFile, 'application/x-ndjson; charset=utf-8'),
    'POST /logs': async (req, res) => {
      const body = await readJson(req, maxBodyBytes);
      if (!isObject(body) || !allowedActions.has(body.action) ||
          typeof body.accountNo !== 'string' || !/^\d{10,16}$/.test(body.accountNo)) {
        throw new HttpError(400, 'VALIDATION_ERROR');
      }
      const requestId = randomUUID();
      await store.writeAudit({ requestId, action: body.action, accountNo: body.accountNo });
      sendJson(res, 201, { requestId });
    },
    'GET /records': async (req, res) => sendJson(res, 200, { data: await store.readRecords() }),
    'POST /records': async (req, res) => {
      const body = await readJson(req, maxBodyBytes);
      if (!isObject(body) || typeof body.title !== 'string' ||
          body.title.trim().length < 1 || body.title.length > 100) {
        throw new HttpError(400, 'VALIDATION_ERROR');
      }
      const record = await store.addRecord(body.title.trim());
      sendJson(res, 201, { data: record });
    },
    'GET /accounts/statement': async (req, res, url) => {
      const month = url.searchParams.get('month');
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? '')) {
        throw new HttpError(400, 'VALIDATION_ERROR');
      }
      const file = statements.get(month);
      if (!file) throw new HttpError(404, 'STATEMENT_NOT_FOUND');
      await streamFile(res, file, 'text/csv; charset=utf-8', `statement-${month}.csv`);
    },
  };

  const server = createServer({ maxHeaderSize: 16 * 1024 }, async (req, res) => {
    try {
      if ((req.url?.length ?? 0) > 2048) throw new HttpError(414, 'URI_TOO_LONG');
      let url;
      try { url = new URL(req.url, 'http://localhost'); }
      catch { throw new HttpError(400, 'INVALID_URL'); }
      const handler = routes[`${req.method} ${url.pathname}`];
      if (!handler) {
        const methods = Object.keys(routes).filter((key) => key.split(' ')[1] === url.pathname)
          .map((key) => key.split(' ')[0]);
        if (methods.length) {
          res.setHeader('Allow', methods.join(', '));
          throw new HttpError(405, 'METHOD_NOT_ALLOWED');
        }
        throw new HttpError(404, 'NOT_FOUND');
      }
      await handler(req, res, url);
    } catch (error) {
      if (res.destroyed || res.writableEnded) return;
      if (res.headersSent) { res.destroy(); return; }
      const status = error instanceof HttpError ? error.status : error.code === 'ENOENT' ? 404 : 500;
      if (status === 500) logger.error('REQUEST_ERROR', { code: error.code ?? error.name });
      // Tutup koneksi jika body belum selesai agar body yang ditolak tidak menggantung.
      const headers = req.complete ? {} : { Connection: 'close' };
      sendError(res, status,
        error instanceof HttpError ? error.code : status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR', headers);
    }
  });
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;
  server.setTimeout(15_000, (socket) => socket.destroy());
  return server;
}
