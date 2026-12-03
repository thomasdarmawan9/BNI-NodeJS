import { fail } from '../errors.js';

export function cents(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d{0,17})\.\d{2}$/.test(value)) {
    fail('VALIDATION_ERROR', 'Uang harus string desimal dengan dua digit pecahan');
  }
  return BigInt(value.replace('.', ''));
}
export function decimal(value) {
  const sign = value < 0n ? '-' : '';
  const text = (value < 0n ? -value : value).toString().padStart(3, '0');
  return `${sign}${text.slice(0, -2)}.${text.slice(-2)}`;
}
