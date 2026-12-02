const targets = [
  { accountNo: '1234567890', status: 'ACTIVE' },
  { accountNo: '1234567891', status: 'BLOCKED' },
];
export function createTransfersRepository() {
  const simulated = [];
  return {
    async findTarget(accountNo) { return structuredClone(targets.find((row) => row.accountNo === accountNo)); },
    async sourceBalance() { return 1_000_000; },
    async insert(record) { simulated.push(structuredClone(record)); return structuredClone(record); },
    async list() { return structuredClone(simulated); },
  };
}
