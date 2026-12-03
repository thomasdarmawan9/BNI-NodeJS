import express from 'express';
import { readFile } from 'node:fs/promises';
import { createRepository } from './repositories/bank.repository.js';
import { createBankService } from './services/bank.service.js';
import { createController } from './controllers/bank.controller.js';
import { createRouter } from './routes/api.routes.js';
import { context, authenticate, media, errorHandler } from './middleware/http.js';
import { graphqlHandler, operations } from './graphql/schema.js';
import { fail } from './errors.js';

export function createApp({ repository = createRepository() } = {}) {
  const app = express();
  app.disable('x-powered-by'); app.disable('etag');
  app.set('query parser', 'simple');
  app.use(context);
  app.use(express.json({ type: ['application/json', 'application/merge-patch+json'], limit: '10kb' }));
  app.get('/', (req, res) => res.json({ session: 29, storage: 'memory', authentication: 'demo', docs: '/openapi.json', api: '/api/v1', graphql: '/graphql/operations' }));
  app.get('/health', (req, res) => res.json({ status: 'ok', session: 29, mode: 'demo' }));
  app.get('/openapi.json', async (req, res) => res.json(JSON.parse(await readFile(new URL('../openapi.json', import.meta.url), 'utf8'))));
  app.get('/graphql/operations', (req, res) => res.json(operations));
  const service = createBankService(repository);
  app.use('/api/v1', authenticate, createRouter(createController(service)));
  app.post('/graphql', authenticate, media('application/json'), graphqlHandler(service));
  app.use((req, res) => fail('NOT_FOUND', 'Route tidak ditemukan'));
  app.use(errorHandler);
  return app;
}
