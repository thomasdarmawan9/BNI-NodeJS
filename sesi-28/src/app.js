import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { requestContext } from './middleware/request-context.js';
import { requestLogger } from './middleware/request-logger.js';
import { errorHandler } from './middleware/error-handler.js';
import { AppError } from './errors.js';
import { createTransfersRepository } from './repositories/transfers.repository.js';
import { createTransfersService } from './services/transfers.service.js';
import { createTransfersController } from './controllers/transfers.controller.js';
import { createApiRouter } from './routes/api.routes.js';
import { createExamplesRouter } from './routes/examples.routes.js';

const jsonLogger = {
  info: (entry) => console.log(JSON.stringify(entry)),
  error: (entry) => console.error(JSON.stringify(entry)),
};

export function createApp({ logger = jsonLogger, repository = createTransfersRepository(), enableExamples = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('query parser', 'simple');
  // PPT slide 18: context -> logger -> security -> parser -> router -> 404 -> error.
  app.use(requestContext);
  app.use(requestLogger(logger));
  const production = app.get('env') === 'production';
  app.use(helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: production ? [] : null } },
    strictTransportSecurity: production ? undefined : false,
  }));
  // Limit transfer dipasang SEBELUM parser umum, sehingga body tidak terlanjur dibaca dengan limit 100kb.
  app.use('/api/transfers', express.json({ limit: '10kb' }),
    express.urlencoded({ extended: false, limit: '10kb', parameterLimit: 20 }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb', parameterLimit: 100 }));
  app.get('/health', (req, res) => res.json({ status: 'ok', session: 28 }));
  app.use('/assets', express.static(path.join(import.meta.dirname, '..', 'public'), { index: false, dotfiles: 'ignore' }));
  app.get('/', (req, res) => res.sendFile(path.join(import.meta.dirname, '..', 'public', 'index.html')));
  const service = createTransfersService(repository);
  app.use('/api', createApiRouter(createTransfersController(service)));
  if (enableExamples) {
    app.use('/examples', (req, res, next) => { req.trace = ['path-prefix']; next(); });
    app.use('/examples', createExamplesRouter());
  }
  app.use((req, res, next) => next(new AppError(404, 'NOT_FOUND')));
  app.use(errorHandler(logger));
  return app;
}
