import { buildSchema, graphql, parse, print } from 'graphql';
import { id } from '../lib/input.js';
import { DomainError } from '../errors.js';

export const operations = Object.freeze({
  CustomerName: 'query CustomerName($id: ID!) { customer(id: $id) { id name } }',
  CustomerAccounts: 'query CustomerAccounts($id: ID!) { customer(id: $id) { id name accounts { id type balance } } }',
  RenameCustomer: 'mutation RenameCustomer($id: ID!, $name: String!, $ifMatch: String!) { renameCustomer(id: $id, name: $name, ifMatch: $ifMatch) { id name } }',
});
const allowed = new Set(Object.values(operations).map((source) => print(parse(source))));
const schema = buildSchema(`
  type Account { id: ID!, type: String!, balance: String! }
  type Customer { id: ID!, name: String!, accounts: [Account!]! }
  type Query { customer(id: ID!): Customer }
  type Mutation { renameCustomer(id: ID!, name: String!, ifMatch: String!): Customer }
`);

export function graphqlHandler(service) {
  return async (req, res) => {
    const { query, variables, operationName } = req.body ?? {};
    if (typeof query !== 'string' || query.length > 5000 ||
      (variables !== undefined && (!variables || typeof variables !== 'object' || Array.isArray(variables)))) {
      return res.status(400).json({ errors: [{ message: 'Request GraphQL tidak valid', extensions: { code: 'VALIDATION_ERROR' } }] });
    }
    let trusted = false;
    try { trusted = allowed.has(print(parse(query))); } catch {}
    // Allowlist membatasi depth/width, introspection, dan jumlah resolver demo.
    if (!trusted) return res.status(400).json({ errors: [{ message: 'Gunakan dokumen query pada /graphql/operations', extensions: { code: 'OPERATION_NOT_ALLOWED' } }] });
    const customer = async (key) => {
      const row = await service.customer(req.actor, id(key));
      return { ...row, accounts: () => service.accounts(req.actor, row.id) };
    };
    const rootValue = {
      customer: ({ id: key }) => customer(key),
      async renameCustomer({ id: key, name, ifMatch }) {
        if (!name.trim() || name.length > 100) throw new DomainError('VALIDATION_ERROR', 'name tidak valid');
        await service.updateCustomer(req.actor, id(key), { name: name.trim() }, ifMatch, true);
        return customer(key);
      },
    };
    const result = await graphql({ schema, source: query, rootValue, variableValues: variables, operationName });
    res.json({ ...result, ...(result.errors ? { errors: result.errors.map((error) => ({
      message: error.originalError instanceof DomainError ? error.originalError.message : 'Operasi GraphQL tidak dapat diproses',
      path: error.path, extensions: { code: error.originalError instanceof DomainError ? error.originalError.code : 'GRAPHQL_ERROR' },
    })) } : {}) });
  };
}
