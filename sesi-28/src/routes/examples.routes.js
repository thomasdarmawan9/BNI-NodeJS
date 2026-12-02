import express, { Router } from 'express';
import { readFile } from 'node:fs';
import { AppError } from '../errors.js';

export function createExamplesRouter() {
  const router = Router();
  router.use((req, res, next) => { req.trace.push('router'); next(); });
  router.get('/flow', (req, res, next) => { req.trace.push('route'); next(); }, (req, res) => {
    res.json({ trace: [...req.trace, 'handler'] });
  });
  router.get('/skip-route/:id', (req, res, next) => {
    if (req.params.id === '0') return next('route');
    next();
  }, (req, res) => res.json({ handler: 'normal' }));
  router.get('/skip-route/:id', (req, res) => res.json({ handler: 'fallback' }));
  const child = Router();
  child.use((req, res, next) => req.get('X-Demo') === 'yes' ? next() : next('router'));
  child.get('/', (req, res) => res.json({ handler: 'child-router' }));
  router.use('/skip-router', child, (req, res, next) => next(new AppError(401, 'UNAUTHORIZED')));

  router.post('/body/text', express.text({ type: 'text/plain', limit: '10kb' }), (req, res, next) => {
    if (typeof req.body !== 'string') return next(new AppError(415, 'UNSUPPORTED_MEDIA_TYPE'));
    res.json({ bodyType: 'string', bytes: Buffer.byteLength(req.body) });
  });
  router.post('/body/raw', express.raw({ type: 'application/octet-stream', limit: '10kb' }), (req, res, next) => {
    if (!Buffer.isBuffer(req.body)) return next(new AppError(415, 'UNSUPPORTED_MEDIA_TYPE'));
    res.json({ bodyType: 'Buffer', bytes: req.body.length });
  });
  router.get('/errors/sync', () => { throw new AppError(409, 'CONFLICT'); });
  router.get('/errors/async', async () => { throw new AppError(503, 'RATE_UNAVAILABLE'); });
  router.get('/errors/internal', async () => { throw new TypeError('Demo internal failure'); });
  router.get('/errors/callback', (req, res, next) => {
    readFile(new URL('../../fixtures/missing-rate.json', import.meta.url), 'utf8', (error, data) => {
      // Jangan throw di callback; teruskan error ke Express melalui next.
      if (error) return next(new AppError(503, 'RATE_UNAVAILABLE'));
      return res.type('json').send(data);
    });
  });
  const statusCodes = { '401': 'UNAUTHORIZED', '403': 'FORBIDDEN', '409': 'CONFLICT', '429': 'TOO_MANY_REQUESTS' };
  router.get('/errors/status/:status', (req, res, next) => {
    if (!Object.hasOwn(statusCodes, req.params.status)) return next(new AppError(404, 'NOT_FOUND'));
    next(new AppError(Number(req.params.status), statusCodes[req.params.status]));
  });
  return router;
}
