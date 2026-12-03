import { Router } from 'express';
import { media } from '../middleware/http.js';

export function createRouter(c) {
  const router = Router();
  router.route('/customers').get(c.list).post(media('application/json'), c.create);
  router.route('/customers/:id').get(c.get).put(media('application/json'), c.replace)
    .patch(media('application/merge-patch+json'), c.patch).delete(c.remove);
  router.route('/customers/:id/accounts').get(c.accounts).post(media('application/json'), c.createAccount);
  router.route('/accounts/:id').get(c.account).patch(media('application/merge-patch+json'), c.accountStatus);
  router.get('/accounts/:id/transactions', c.transactions);
  router.post('/transfers', media('application/json'), c.transfer);
  router.get('/transfers/:id', c.getTransfer);
  // 405 hanya untuk path yang dikenal; jangan menimpa 404 path yang tidak ada.
  const allowed = {
    '/customers': 'GET, HEAD, POST', '/customers/:id': 'GET, HEAD, PUT, PATCH, DELETE',
    '/customers/:id/accounts': 'GET, HEAD, POST', '/accounts/:id': 'GET, HEAD, PATCH',
    '/accounts/:id/transactions': 'GET, HEAD', '/transfers': 'POST', '/transfers/:id': 'GET, HEAD',
  };
  for (const [path, methods] of Object.entries(allowed)) {
    router.all(path, (req, res) => res.set('Allow', methods).status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Method tidak diizinkan', requestId: req.requestId } }));
  }
  return router;
}
