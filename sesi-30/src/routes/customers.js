import { Router } from 'express';
import { parseId, filter, AppError, notFound } from '../lib/http.js';

export function createCustomersRouter(repo) {
  const router = Router();
  router.get('/customers', async (req, res) => {
    const segment = filter(req.query.segment, 'segment', 10), q = filter(req.query.q, 'q');
    if (segment && !['UMKM', 'INDIVIDU'].includes(segment)) throw new AppError(400, 'VALIDATION_ERROR', 'segment tidak valid');
    const data = await repo.list({ segment, q });
    res.json({ data, total: data.length });
  });
  router.get('/customers/:id', async (req, res) => {
    const id = parseId(req.params.id);
    const row = await repo.get(id);
    if (!row) return notFound(`Nasabah ${id}`);
    res.json(row);
  });
  router.get('/customers/:id/accounts', async (req, res) => {
    const id = parseId(req.params.id);
    if (!await repo.get(id)) return notFound(`Nasabah ${id}`);
    res.json({ data: await repo.accounts(id) });
  });
  return router;
}
