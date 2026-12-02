import { AppError } from '../errors.js';

const SORTABLE = Object.freeze({ date: 'txn_at', amount: 'amount' });
export function parseSort(value = 'date') {
  if (typeof value !== 'string' || !Object.hasOwn(SORTABLE, value)) {
    throw new AppError(400, 'INVALID_SORT', [{ field: 'sort' }]);
  }
  return { key: value, column: SORTABLE[value] };
}
export function parsePaging(query) {
  function integer(value, field, fallback) {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
      throw new AppError(400, 'INVALID_PAGING', [{ field }]);
    }
    return Number(value);
  }
  const page = integer(query.page, 'page', 1);
  const size = integer(query.size, 'size', 20);
  // Pilihan konsisten: input salah ditolak 400, tidak dikoreksi diam-diam.
  if (size > 100 || !Number.isSafeInteger((page - 1) * size)) {
    throw new AppError(400, 'INVALID_PAGING', [{ field: 'size' }]);
  }
  return { page, size };
}
