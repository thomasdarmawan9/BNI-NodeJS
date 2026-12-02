import { Router } from 'express';
import { positiveId } from '../lib/input.js';

export function createAccountsRouter(controller) {
  const router = Router();
  router.param('id', (req, res, next, value) => {
    try { req.accountId = positiveId(value); next(); }
    catch (error) { next(error); }
  });
  router.get('/', controller.list);
  // PPT slide 36: path spesifik sebelum /:id.
  router.get('/summary', controller.summary);
  router.get('/:id/balance', controller.getBalance);
  router.get('/:id', controller.getById);
  return router;
}

export function createCustomersRouter(controller) {
  const accounts = Router({ mergeParams: true });
  accounts.get('/', controller.customerAccounts);
  accounts.get('/:type', controller.customerAccounts);
  const customers = Router();
  customers.use('/:customerId/accounts', accounts);
  return customers;
}
