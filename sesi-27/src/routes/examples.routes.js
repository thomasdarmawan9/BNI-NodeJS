import { Router } from 'express';
import { positiveId } from '../lib/input.js';

export function createExamplesRouter() {
  const router = Router();
  // Express 5 memakai braces untuk segment opsional, bukan /users/:id?.
  router.get('/users{/:id}', (req, res) => {
    res.json({ id: req.params.id === undefined ? null : positiveId(req.params.id) });
  });
  router.get('/files/*path', (req, res) => res.json({ segments: req.params.path }));
  const catchAll = Router();
  catchAll.get('/{*splat}', (req, res) => res.json({ segments: req.params.splat ?? [] }));
  router.use('/catch-all', catchAll);
  router.get(['/hello', '/hi'], (req, res) => res.send('Halo dari Express 5'));
  router.get('/old-home', (req, res) => res.redirect('/'));
  router.get('/status', (req, res) => res.sendStatus(204));
  router.route('/methods')
    .get((req, res) => res.json({ method: req.method }))
    .post((req, res) => res.location('/examples/methods').status(201).json({ method: req.method }))
    .put((req, res) => res.json({ method: req.method }))
    .patch((req, res) => res.json({ method: req.method }))
    .delete((req, res) => res.sendStatus(204));
  router.all('/only-get', (req, res, next) => {
    if (['GET', 'HEAD'].includes(req.method)) return next();
    return res.set('Allow', 'GET, HEAD').status(405).json({ error: { code: 'METHOD_NOT_ALLOWED' } });
  });
  router.get('/only-get', (req, res) => res.json({ method: req.method }));
  return router;
}
