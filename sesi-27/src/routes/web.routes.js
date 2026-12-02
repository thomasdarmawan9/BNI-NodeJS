import { Router } from 'express';

export function createWebRouter(service) {
  const router = Router();
  router.get('/', (req, res) => res.render('index', { title: 'Sesi 27 · Express.js' }));
  router.get('/accounts', async (req, res) => {
    // Hanya locals pilihan server, bukan spread req.query atau req.body.
    res.render('accounts/index', { title: 'Daftar Rekening', accounts: await service.list() });
  });
  return router;
}
