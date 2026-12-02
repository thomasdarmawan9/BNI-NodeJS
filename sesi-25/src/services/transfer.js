import { validateAmount } from '../lib/validation.js';

// PPT slide 55: simulasi validasi + publish event, tanpa debit/kredit nyata.
// bus di-inject, sehingga service dapat diuji tanpa menjalankan aplikasi.
export function createTransferService(bus, limit) {
  validateAmount(1, limit); // fail fast untuk konfigurasi.
  return function transfer(trx) {
    if (!trx || typeof trx.refNo !== 'string' || !/^TRX-\d{3}$/.test(trx.refNo)) {
      throw new TypeError('refNo harus berformat TRX-001');
    }
    const check = validateAmount(trx.amount, limit);
    if (!check.ok) {
      bus.emit('transfer:rejected', { ...trx, reason: check.code });
      return false;
    }
    bus.emit('transfer:success', { ...trx });
    return true;
  };
}
