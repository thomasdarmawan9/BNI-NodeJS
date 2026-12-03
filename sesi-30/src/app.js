import express from 'express';
import { SQL } from './db/sql.js';
import { createCustomersRepository } from './repositories/customers.repository.js';
import { createAlpRepository } from './repositories/alp.repository.js';
import { createCustomersRouter } from './routes/customers.js';
import { createAlpRouter } from './routes/alp.js';
import { AppError, errorHandler } from './lib/http.js';

export function createApp({ db }) {
  const app = express();
  app.disable('x-powered-by'); app.set('query parser', 'simple');
  app.use((req, res, next) => { res.set({ 'Cache-Control': 'no-store', 'X-Data-Mode': db.kind }); next(); });
  app.get('/', (req, res) => res.json({ session: 30, mode: db.kind, health: '/health', customers: '/api/customers', lab: '/api/alp/orders' }));
  app.get('/health', async (req, res) => {
    const started = performance.now();
    try {
      const { rows } = await db.query(SQL.health);
      res.json({ status: 'ok', db: db.kind === 'oracle' ? 'up' : 'demo', mode: db.kind,
        dbTime: rows[0].DB_TIME, pool: db.poolStatus(), latencyMs: Math.round(performance.now() - started) });
    } catch {
      res.status(503).json({ status: 'error', db: db.kind === 'oracle' ? 'down' : 'demo-error', mode: db.kind,
        error: { code: 'DB_UNAVAILABLE', message: 'Query health database gagal' } });
    }
  });
  app.use('/api', createCustomersRouter(createCustomersRepository(db)));
  app.use('/api/alp', createAlpRouter(createAlpRepository(db)));
  app.use((req, res, next) => next(new AppError(404, 'NOT_FOUND', 'Route tidak ditemukan')));
  app.use(errorHandler);
  return app;
}
