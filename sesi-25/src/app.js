import { EventEmitter } from 'node:events';
import { loadConfig } from './config.js';
import { formatRupiah, maskAccount } from './lib/format.js';
import { createTransferService } from './services/transfer.js';

const { limit } = loadConfig();
const bus = new EventEmitter({ captureRejections: true });
const summary = { success: 0, rejected: 0, errors: 0 };

// Daftarkan sekali di startup, bukan setiap transaksi.
bus.on('error', (error) => {
  summary.errors++;
  console.error('EVENT_ERROR', error.message);
  process.exitCode = 1;
});
bus.on('transfer:success', ({ refNo, amount, accountNo }) => {
  summary.success++;
  console.log(`AUDIT ${refNo} ${formatRupiah(amount)} -> ${maskAccount(accountNo)}`);
});
bus.on('transfer:success', ({ refNo }) => console.log(`NOTIF ${refNo}: berhasil (simulasi)`));
bus.on('transfer:rejected', ({ refNo, reason }) => {
  summary.rejected++;
  console.log(`REJECT ${refNo} ${reason}`);
});
bus.once('transfer:success', () => console.log('Listener once: sukses pertama saja'));

const transfer = createTransferService(bus, limit);
console.log(`Simulasi transfer; limit ${formatRupiah(limit)}`);
const samples = [
  { refNo: 'TRX-001', amount: 500_000 },
  { refNo: 'TRX-002', amount: -1 },
  { refNo: 'TRX-003', amount: '250000' },
  { refNo: 'TRX-004', amount: limit + 1 },
];
for (const trx of samples) transfer({ ...trx, accountNo: '1234567890' });
console.log('Summary:', summary);
console.log('EventEmitter menyimpan event di memory; contoh ini tidak memindahkan saldo.');
