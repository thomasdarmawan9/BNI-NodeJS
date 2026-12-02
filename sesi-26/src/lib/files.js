import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { writeFile, rename, rm } from 'node:fs/promises';

// PPT slide 10. Hanya untuk file server-controlled dalam directory terpercaya.
// HTTP di bawah memakai mapping ID -> file; tidak menerima nama path dari client.
export function safePath(root, fileName) {
  if (typeof fileName !== 'string' || !fileName || fileName.includes('\0')) {
    throw new Error('INVALID_PATH');
  }
  const base = path.resolve(root);
  const full = path.resolve(base, fileName);
  const relative = path.relative(base, full);
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error('INVALID_PATH');
  }
  return full;
}

// PPT slide 12: file temp di directory yang sama, lalu rename.
// UUID menghindari tabrakan nama temp dalam process yang sama.
export async function saveJson(file, data) {
  const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
    await rename(tmp, file);
  } finally {
    await rm(tmp, { force: true });
  }
}

// PPT slide 13: seluruh read-modify-write harus berada di dalam satu task.
export function createWriteQueue() {
  let queue = Promise.resolve();
  return function enqueue(task) {
    const result = queue.then(task);
    queue = result.catch(() => {}); // antrean pulih, error tetap diterima caller via result.
    return result;
  };
}
