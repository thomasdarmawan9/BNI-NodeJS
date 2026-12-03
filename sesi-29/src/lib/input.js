import { fail } from '../errors.js';
import { cents } from './money.js';

export function id(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    fail('VALIDATION_ERROR', 'id harus integer positif');
  }
  return Number(value);
}
export function object(value, fields) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('VALIDATION_ERROR', 'Body harus object');
  if (Object.keys(value).some((field) => !fields.includes(field))) fail('VALIDATION_ERROR', 'Field tidak diizinkan');
  return value;
}
export function customerInput(body, patch = false) {
  object(body, ['name', 'email', 'phone', 'segment']);
  const result = {};
  for (const field of ['name', 'email', 'phone', 'segment']) {
    if (!Object.hasOwn(body, field)) {
      if (!patch && field !== 'phone') fail('VALIDATION_ERROR', `${field} wajib diisi`);
      continue;
    }
    const value = body[field];
    if (patch && field === 'phone' && value === null) { result.phone = null; continue; }
    if (typeof value !== 'string' || !value.trim() || value.length > 100) fail('VALIDATION_ERROR', `${field} tidak valid`);
    result[field] = value.trim();
    if (field === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) fail('VALIDATION_ERROR', 'email tidak valid');
      result.email = value.toLowerCase();
    }
    if (field === 'segment' && !['INDIVIDU', 'UMKM', 'SME'].includes(value)) fail('VALIDATION_ERROR', 'segment tidak valid');
  }
  if (patch && !Object.keys(result).length) fail('VALIDATION_ERROR', 'PATCH tidak boleh kosong');
  return result;
}
export function transferInput(body) {
  object(body, ['fromAccountId', 'toAccountId', 'amount']);
  for (const field of ['fromAccountId', 'toAccountId']) {
    if (!Number.isSafeInteger(body[field]) || body[field] <= 0) fail('VALIDATION_ERROR', `${field} tidak valid`);
  }
  if (cents(body.amount) <= 0n) fail('VALIDATION_ERROR', 'amount harus positif');
  return { fromAccountId: body.fromAccountId, toAccountId: body.toAccountId, amount: body.amount };
}
export function paging(query) {
  const page = id(query.page ?? '1');
  const pageSize = id(query.pageSize ?? '20');
  if (pageSize > 100 || !Number.isSafeInteger(page * pageSize)) fail('VALIDATION_ERROR', 'Pagination tidak valid');
  return { page, pageSize };
}
export function date(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
    fail('VALIDATION_ERROR', 'Tanggal harus YYYY-MM-DD yang valid');
  }
  return value;
}
