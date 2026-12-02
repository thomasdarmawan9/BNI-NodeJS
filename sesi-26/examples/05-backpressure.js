import { Writable, Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { once } from 'node:events';

function slowSink() {
  return new Writable({
    highWaterMark: 16,
    write(chunk, encoding, done) { setTimeout(done, 2); },
  });
}

// PPT slide 23: write() false -> tunggu drain sebelum menulis berikutnya.
const sink = slowSink();
let pauses = 0;
for (let i = 0; i < 5; i++) {
  if (!sink.write(Buffer.alloc(16, i))) { pauses++; await once(sink, 'drain'); }
}
const finished = once(sink, 'finish');
sink.end();
await finished;
console.log('Producer menunggu drain:', pauses, 'kali');

// pipeline menangani backpressure dan error antar-stream secara otomatis.
await pipeline(Readable.from([Buffer.alloc(16), Buffer.alloc(16)]), slowSink());
console.log('Pipeline ke writable lambat selesai dan sudah flush');
