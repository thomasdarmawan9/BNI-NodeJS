import { Router } from 'express';
import { parseId, filter, notFound } from '../lib/http.js';

export function createAlpRouter(repo) {
  const router = Router();
  router.get('/orders', async (req, res) => {
    const data = await repo.list(filter(req.query.status, 'status', 30));
    res.json({ data, total: data.length });
  });
  router.get('/orders/:id', async (req, res) => {
    const row = await repo.get(parseId(req.params.id));
    if (!row) return notFound('Order');
    res.json(row);
  });
  router.get('/orders/:id/items', async (req, res) => {
    const id = parseId(req.params.id);
    if (!await repo.get(id)) return notFound('Order');
    res.json({ data: await repo.items(id) });
  });
  return router;
}
