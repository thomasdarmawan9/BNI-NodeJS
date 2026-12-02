import { readFile } from 'node:fs';

// PPT slide 37: error I/O dan JSON.parse ditangani di dalam callback.
export function readJsonCallback(file, callback) {
  readFile(file, 'utf8', (error, raw) => {
    if (error) return callback(error);
    let value;
    try {
      value = JSON.parse(raw);
    } catch (parseError) {
      return callback(parseError);
    }
    callback(null, value);
  });
}
