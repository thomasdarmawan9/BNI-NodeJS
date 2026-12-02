import { InputError } from '../errors.js';

export function positiveId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new InputError('INVALID_ID');
  }
  return Number(value);
}

export function paging(query) {
  let page, size;
  try { page = positiveId(query.page ?? '1'); size = positiveId(query.size ?? '20'); }
  catch { throw new InputError('INVALID_PAGING'); }
  if (size > 100 || !Number.isSafeInteger((page - 1) * size)) throw new InputError('INVALID_PAGING');
  return { page, size };
}

export function transactionType(value) {
  if (value !== undefined && !['DEBIT', 'CREDIT'].includes(value)) throw new InputError('INVALID_TYPE');
  return value;
}
