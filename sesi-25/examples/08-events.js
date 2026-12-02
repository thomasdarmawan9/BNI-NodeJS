import { EventEmitter, once } from 'node:events';

const bus = new EventEmitter({ captureRejections: true });
bus.on('error', (error) => console.log('Error ditangani:', error.message));
function audit() { console.log('B: audit'); }
bus.on('paid', () => console.log('A: notif'));
bus.on('paid', audit);
bus.once('paid', () => console.log('C: once'));
bus.prependListener('paid', () => console.log('Pertama: prepend'));
console.log('before');
console.log('emit punya listener:', bus.emit('paid'));
console.log('after');
bus.off('paid', audit);
console.log('Jumlah listener setelah off + once:', bus.listenerCount('paid'));
bus.emit('paid');

// Await event error hanya untuk observasi demo; emit sendiri tidak menunggu Promise listener.
const observedError = once(bus, 'error');
bus.on('notify', async () => { throw new Error('Gateway notifikasi gagal (simulasi)'); });
bus.emit('notify');
console.log('emit notify sudah return, listener async belum selesai');
await observedError;
bus.emit('error', new Error('Contoh error eksplisit'));
