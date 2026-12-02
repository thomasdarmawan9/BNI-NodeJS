import { Transform } from 'node:stream';
import { StringDecoder } from 'node:string_decoder';

// PPT slide 18 + 25: decoder menjaga UTF-8 yang terpotong antar-chunk.
export class LineSplitter extends Transform {
  #decoder = new StringDecoder('utf8');
  #rest = '';
  #maxLineLength;

  constructor({ maxLineLength = 64 * 1024 } = {}) {
    super({ readableObjectMode: true });
    this.#maxLineLength = maxLineLength;
  }

  #consume(text, final = false) {
    this.#rest += text;
    let index;
    while ((index = this.#rest.indexOf('\n')) !== -1) {
      const line = this.#rest.slice(0, index).replace(/\r$/, '');
      this.#rest = this.#rest.slice(index + 1);
      if (line.length > this.#maxLineLength) throw new Error('LINE_TOO_LONG');
      if (line.trim()) this.push(line);
    }
    if (this.#rest.length > this.#maxLineLength) throw new Error('LINE_TOO_LONG');
    if (final && this.#rest.trim()) this.push(this.#rest.replace(/\r$/, ''));
  }

  _transform(chunk, encoding, done) {
    try { this.#consume(this.#decoder.write(chunk)); done(); }
    catch (error) { done(error); }
  }

  _flush(done) {
    try { this.#consume(this.#decoder.end(), true); done(); }
    catch (error) { done(error); }
  }
}
