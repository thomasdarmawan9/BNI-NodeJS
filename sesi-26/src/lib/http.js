import { HttpError } from './errors.js';

export function sendJson(res, status, body, headers = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(payload);
}

export function sendError(res, status, code, headers) {
  sendJson(res, status, { error: { code } }, headers);
}

export async function readBody(req, maxBytes) {
  const declared = req.headers['content-length'];
  if (declared !== undefined && Number(declared) > maxBytes) {
    throw new HttpError(413, 'BODY_TOO_LARGE');
  }
  let size = 0;
  const chunks = [];
  // Break/throw dari iterator default menghancurkan request sebelum 413 terkirim.
  // destroyOnReturn:false memberi kesempatan mengirim error + Connection:close.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBytes) throw new HttpError(413, 'BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function readJson(req, maxBytes) {
  const type = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE');
  const text = await readBody(req, maxBytes);
  try { return JSON.parse(text); }
  catch { throw new HttpError(400, 'INVALID_JSON'); }
}

export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
