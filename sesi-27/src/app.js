import express from 'express';
import path from 'node:path';
import { createAccountsRepository } from './repositories/accounts.repository.js';
import { createAccountsService } from './services/accounts.service.js';
import { createAccountsController } from './controllers/accounts.controller.js';
import { createAccountsRouter, createCustomersRouter } from './routes/accounts.routes.js';
import { createExamplesRouter } from './routes/examples.routes.js';
import { createWebRouter } from './routes/web.routes.js';
import { errorHandler } from './middleware/error-handler.js';
import { formatRupiah } from './lib/format.js';

export function createApp({ repository = createAccountsRepository(), logger = console } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('query parser', 'simple');
  app.set('view engine', 'ejs');
  app.set('views', path.join(import.meta.dirname, '..', 'views'));
  app.locals.formatRupiah = formatRupiah;
  const service = createAccountsService(repository);
  const controller = createAccountsController(service);
  app.use('/assets', express.static(path.join(import.meta.dirname, '..', 'public'), {
    maxAge: '1h', index: false, dotfiles: 'ignore',
  }));
  app.get('/health', (req, res) => res.json({ status: 'ok', session: 27 }));
  app.use('/api/accounts', createAccountsRouter(controller));
  app.use('/api/customers', createCustomersRouter(controller));
  app.get('/api/transactions', controller.transactions);
  app.use('/examples', createExamplesRouter());
  app.use(createWebRouter(service));
  // API mendapat JSON, browser mendapat HTML. Pasang sesudah semua router.
  app.use((req, res) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      return res.status(404).json({ error: { code: 'NOT_FOUND' } });
    }
    return res.status(404).render('not-found', { title: 'Halaman tidak ditemukan', path: req.path });
  });
  app.use(errorHandler(logger));
  return app;
}
