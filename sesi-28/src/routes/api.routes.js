import { Router } from 'express';
import { requireContentType } from '../middleware/require-content-type.js';
import { requireChannel } from '../middleware/require-channel.js';
import { normalizeTransfer, validateBody } from '../middleware/validate-body.js';
import { transferRules } from '../validation/transfer.rules.js';
import { parsePaging, parseSort } from '../validation/query.js';

const transactions = [
  { id: 'TRX-001', txn_at: '2026-11-20', amount: 500000 },
  { id: 'TRX-002', txn_at: '2026-11-21', amount: 125000 },
  { id: 'TRX-003', txn_at: '2026-11-22', amount: 250000 },
];

export function createApiRouter(controller) {
  const router = Router();
  router.post('/transfers',
    requireContentType('application/json', 'application/x-www-form-urlencoded'),
    requireChannel('MOBILE', 'WEB'), normalizeTransfer, validateBody(transferRules), controller.create);
  router.get('/transfers', controller.list);
  router.get('/transactions', (req, res) => {
    const { page, size } = parsePaging(req.query);
    const sort = parseSort(req.query.sort);
    const sorted = [...transactions].sort((a, b) => a[sort.column] < b[sort.column] ? -1 : a[sort.column] > b[sort.column] ? 1 : 0);
    res.json({ data: sorted.slice((page - 1) * size, page * size), page, size, total: sorted.length, sort: sort.key });
  });
  router.post('/echo', requireContentType('application/json', 'application/x-www-form-urlencoded'), (req, res) => {
    res.json({ bodyType: Array.isArray(req.body) ? 'array' : typeof req.body, keys: Object.keys(req.body ?? {}) });
  });
  return router;
}
