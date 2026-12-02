// Format latihan: tiga kolom, tanpa quoted comma atau newline di dalam field.
export async function* totalMutasi(lines) {
  let sum = 0;
  let row = 0;
  for await (const line of lines) {
    row++;
    const text = row === 1 ? line.replace(/^\uFEFF/, '') : line;
    if (row === 1) {
      if (text !== 'refNo,amount,description') throw new Error('INVALID_HEADER');
      continue;
    }
    const fields = text.split(',');
    if (fields.length !== 3 || !fields[0] || !/^-?\d+$/.test(fields[1]) || !fields[2]) {
      throw new Error(`INVALID_ROW:${row}`);
    }
    const amount = Number(fields[1]);
    if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(sum + amount)) {
      throw new Error(`INVALID_AMOUNT:${row}`);
    }
    sum += amount;
  }
  if (row === 0) throw new Error('EMPTY_CSV');
  yield `TOTAL,${sum}\n`;
}
