import { InputError } from '../errors.js';
import { paging, positiveId, transactionType } from '../lib/input.js';

export function createAccountsController(service) {
  return {
    async list(req, res) { res.json({ data: await service.list() }); },
    async getById(req, res) { res.json({ data: await service.getById(req.accountId) }); },
    async getBalance(req, res) { res.json(await service.getBalance(req.accountId)); },
    async summary(req, res) { res.json(await service.summary()); },
    async transactions(req, res) {
      res.json(await service.transactions({ ...paging(req.query), type: transactionType(req.query.type) }));
    },
    async customerAccounts(req, res) {
      const customerId = positiveId(req.params.customerId);
      const { type } = req.params;
      if (type !== undefined && !['SAV', 'GIRO'].includes(type)) throw new InputError('INVALID_ACCOUNT_TYPE');
      res.json({ customerId, data: await service.list({ customerId, type }) });
    },
  };
}
