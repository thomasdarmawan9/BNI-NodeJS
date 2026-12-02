import { createRequire } from 'node:module';
import Money, { CURRENCY, toMinorUnit } from './modules/money.js';
import legacyFormat from './modules/format.cjs';
import { total, tambah } from './modules/counter.mjs';
import loadMoney from './modules/interop.cjs';
import limits from '../fixtures/limits.json' with { type: 'json' };
import { formatRupiah, maskAccount } from '../src/lib/format.js';
import { validateAmount } from '../src/lib/validation.js';

const require = createRequire(import.meta.url);
const first = require('./modules/counter.cjs');
const second = require('./modules/counter.cjs');
first.tambah();
tambah();
console.log('CJS cache: object yang sama?', first === second);
console.log('ESM live binding:', total, '| CJS snapshot:', first.total, '| getter:', first.getTotal());
console.log('Default export:', new Money(500), 'named:', CURRENCY, toMinorUnit(500));
console.log('ESM -> CJS:', legacyFormat.formatRupiah(250_000));
console.log('CJS -> ESM:', (await loadMoney()).CURRENCY);
console.log('Module directory:', import.meta.dirname);
console.log('JSON import:', limits);
console.log(formatRupiah(500_000), maskAccount('1234567890'));
for (const value of [500_000, '500000', NaN, 0, -1, 1.5, 25_000_001]) {
  console.log(value, '=>', validateAmount(value, limits.transferLimit));
}
