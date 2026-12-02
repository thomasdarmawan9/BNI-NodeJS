import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createWriteQueue, saveJson } from './lib/files.js';

export function maskAccount(accountNo) {
  return accountNo.slice(-4).padStart(accountNo.length, '*');
}

export async function createStore(dataDir) {
  await mkdir(dataDir, { recursive: true });
  const recordsFile = path.join(dataDir, 'records.json');
  const auditFile = path.join(dataDir, 'audit.log');
  try { await writeFile(recordsFile, '[]\n', { flag: 'wx' }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  await appendFile(auditFile, '');
  const enqueueRecord = createWriteQueue();
  const enqueueAudit = createWriteQueue();

  async function readRecords() {
    const records = JSON.parse(await readFile(recordsFile, 'utf8'));
    if (!Array.isArray(records)) throw new Error('INVALID_RECORDS_FILE');
    return records;
  }
  // Data rusak tidak boleh diam-diam ditimpa dengan array kosong.
  await readRecords();

  return {
    auditFile,
    readRecords,
    addRecord(title) {
      return enqueueRecord(async () => {
        const records = await readRecords();
        const record = { id: randomUUID(), title, createdAt: new Date().toISOString() };
        records.push(record);
        await saveJson(recordsFile, records);
        return record;
      });
    },
    writeAudit({ requestId, action, accountNo }) {
      // PPT slide 46: pilih field eksplisit; jangan menyimpan seluruh request body.
      const entry = {
        time: new Date().toISOString(), requestId, action, account: maskAccount(accountNo),
      };
      return enqueueAudit(async () => {
        await appendFile(auditFile, `${JSON.stringify(entry)}\n`, 'utf8');
        return entry;
      });
    },
  };
}
