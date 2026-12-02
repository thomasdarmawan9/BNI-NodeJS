import { randomUUID } from 'node:crypto';
import { AppError } from '../errors.js';

export function createTransfersService(repo) {
  return {
    async transfer({ to, amount, note }) {
      const target = await repo.findTarget(to);
      if (!target) throw new AppError(404, 'ACCOUNT_NOT_FOUND');
      if (target.status !== 'ACTIVE') throw new AppError(409, 'ACCOUNT_BLOCKED');
      if (amount > 25_000_000) throw new AppError(409, 'LIMIT_EXCEEDED');
      if (amount > await repo.sourceBalance()) throw new AppError(409, 'INSUFFICIENT_FUNDS');
      // Simulasi: tidak ada debit/kredit; balance dan status tidak dibaca dari body.
      return repo.insert({
        id: randomUUID(), toMasked: to.slice(-4).padStart(to.length, '*'), amount,
        ...(note === undefined ? {} : { note }), status: 'SIMULATED', createdAt: new Date().toISOString(),
      });
    },
    async list() { return repo.list(); },
  };
}
