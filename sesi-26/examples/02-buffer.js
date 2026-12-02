import { Readable } from 'node:stream';

const name = 'José';
const bytes = Buffer.from(name, 'utf8');
console.log('Karakter:', name.length, '| Byte:', Buffer.byteLength(name));
console.log('Buffer:', bytes, '| Base64:', bytes.toString('base64'));
console.log('Buffer.alloc aman:', Buffer.alloc(4));
const chunks = [bytes.subarray(0, 4), bytes.subarray(4)];
console.log('Decode per chunk (rusak):', chunks.map((chunk) => chunk.toString('utf8')).join(''));
const source = Readable.from(chunks);
source.setEncoding('utf8');
let text = '';
for await (const chunk of source) text += chunk;
console.log('setEncoding (utuh):', text);
console.log('Buffer.concat (utuh):', Buffer.concat(chunks).toString('utf8'));
