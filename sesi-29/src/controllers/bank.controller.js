import { id, customerInput, transferInput, paging, date, object } from '../lib/input.js';
import { fail } from '../errors.js';
import { customerView, accountView, etag } from '../views/presenters.js';

export function createController(service) {
  const present = (res, row) => res.set('ETag', etag(row)).json(customerView(row));
  return {
    async list(req, res) {
      const result = await service.customers(req.actor, paging(req.query));
      res.json({ ...result, data: result.data.map(customerView) });
    },
    async get(req, res) {
      const row = await service.customer(req.actor, id(req.params.id));
      res.set({ ETag: etag(row), 'Cache-Control': 'private, no-cache' });
      const candidates = (req.get('If-None-Match') ?? '').split(',').map((value) => value.trim().replace(/^W\//, ''));
      if (candidates.includes(etag(row)) || candidates.includes('*')) return res.status(304).end();
      res.json(customerView(row));
    },
    async create(req, res) {
      const row = await service.createCustomer(req.actor, customerInput(req.body));
      res.status(201).location(`${req.baseUrl}/customers/${row.id}`);
      present(res, row);
    },
    async replace(req, res) { present(res, await service.updateCustomer(req.actor, id(req.params.id), customerInput(req.body), req.get('If-Match'), false)); },
    async patch(req, res) { present(res, await service.updateCustomer(req.actor, id(req.params.id), customerInput(req.body, true), req.get('If-Match'), true)); },
    async remove(req, res) { await service.deleteCustomer(req.actor, id(req.params.id)); res.status(204).end(); },
    async accounts(req, res) { res.json({ data: (await service.accounts(req.actor, id(req.params.id))).map(accountView) }); },
    async createAccount(req, res) {
      object(req.body, ['type']);
      if (!['SAVINGS', 'CURRENT'].includes(req.body.type)) fail('VALIDATION_ERROR', 'type tidak valid');
      const row = await service.createAccount(req.actor, id(req.params.id), req.body.type);
      res.status(201).location(`${req.baseUrl}/accounts/${row.id}`).json(accountView(row));
    },
    async account(req, res) { res.json(accountView(await service.account(req.actor, id(req.params.id)))); },
    async accountStatus(req, res) {
      object(req.body, ['status']);
      if (!['ACTIVE', 'BLOCKED'].includes(req.body.status)) fail('VALIDATION_ERROR', 'Hanya status ACTIVE/BLOCKED yang boleh diubah');
      res.json(accountView(await service.setAccountStatus(req.actor, id(req.params.id), req.body.status)));
    },
    async transactions(req, res) {
      const from = date(req.query.from), to = date(req.query.to);
      if (from && to && from > to) fail('VALIDATION_ERROR', 'from melewati to');
      res.json(await service.transactions(req.actor, id(req.params.id), { ...paging(req.query), from, to }));
    },
    async transfer(req, res) {
      const result = await service.transfer(req.actor, transferInput(req.body), req.get('Idempotency-Key'));
      res.status(201).location(`${req.baseUrl}/transfers/${result.data.id}`)
        .set('Idempotency-Replayed', String(result.replayed)).json(result.data);
    },
    async getTransfer(req, res) { res.json(await service.getTransfer(req.actor, id(req.params.id))); },
  };
}
