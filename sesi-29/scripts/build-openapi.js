import { writeFile } from 'node:fs/promises';

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ 'application/json': { schema } });
const response = (schema, description = 'Berhasil') => ({ description, ...(schema ? { content: json(schema) } : {}) });
const fields = { name: { type: 'string', minLength: 1, maxLength: 100 }, email: { type: 'string', format: 'email' }, phone: { type: 'string', minLength: 1, maxLength: 100 }, segment: { enum: ['INDIVIDU', 'UMKM', 'SME'] } };
const schemas = {
  Error: { type: 'object', required: ['error'], properties: { error: { type: 'object', required: ['code', 'message', 'requestId'], properties: { code: { type: 'string' }, message: { type: 'string' }, requestId: { type: 'string', format: 'uuid' } } } } },
  CustomerInput: { type: 'object', additionalProperties: false, required: ['name', 'email', 'segment'], properties: fields },
  CustomerPatch: { type: 'object', additionalProperties: false, minProperties: 1, properties: { ...fields, phone: { type: ['string', 'null'] } } },
  Customer: { type: 'object', required: ['id', 'name', 'email', 'segment', 'status'], properties: { id: { type: 'integer' }, ...fields, status: { enum: ['ACTIVE', 'INACTIVE'] } } },
  Money: { type: 'string', pattern: '^(0|[1-9][0-9]{0,17})\\.[0-9]{2}$', example: '14550000.00' },
  Account: { type: 'object', required: ['id', 'customerId', 'accountNo', 'type', 'balance', 'currency', 'status', 'openedAt'], properties: {
    id: { type: 'integer' }, customerId: { type: 'integer' }, accountNo: { type: 'string', example: '******7890' }, type: { enum: ['SAVINGS', 'CURRENT'] }, balance: ref('Money'), currency: { const: 'IDR' }, status: { enum: ['ACTIVE', 'BLOCKED'] }, openedAt: { type: 'string', format: 'date-time' },
  } },
  TransferInput: { type: 'object', additionalProperties: false, required: ['fromAccountId', 'toAccountId', 'amount'], properties: { fromAccountId: { type: 'integer', minimum: 1 }, toAccountId: { type: 'integer', minimum: 1 }, amount: ref('Money') } },
  Transfer: { type: 'object', required: ['id', 'fromAccountId', 'toAccountId', 'amount', 'status', 'createdAt'], properties: { id: { type: 'integer' }, fromAccountId: { type: 'integer' }, toAccountId: { type: 'integer' }, amount: ref('Money'), status: { const: 'SUCCESS' }, createdAt: { type: 'string', format: 'date-time' } } },
  Transaction: { type: 'object', properties: { id: { type: 'integer' }, accountId: { type: 'integer' }, transferId: { type: 'integer' }, type: { enum: ['DEBIT', 'CREDIT'] }, amount: ref('Money'), createdAt: { type: 'string', format: 'date-time' } } },
};
const page = (schema) => ({ type: 'object', required: ['data', 'page', 'pageSize', 'total'], properties: { data: { type: 'array', items: schema }, page: { type: 'integer' }, pageSize: { type: 'integer' }, total: { type: 'integer' } } });
const collection = (schema) => ({ type: 'object', required: ['data'], properties: { data: { type: 'array', items: schema } } });
const errors = Object.fromEntries([400, 401, 403, 404, 405, 409, 412, 413, 415, 428, 500].map((code) => [code, response(ref('Error'), `HTTP ${code}; lihat daftar code di README`)]));
const pagination = ['page', 'pageSize'].map((name) => ({ in: 'query', name, schema: { type: 'integer', minimum: 1, ...(name === 'pageSize' ? { maximum: 100, default: 20 } : { default: 1 }) } }));
const identifier = { in: 'path', name: 'id', required: true, schema: { type: 'integer', minimum: 1 } };
const ifMatch = { in: 'header', name: 'If-Match', required: true, schema: { type: 'string' }, description: 'ETag kuat persis dari GET terakhir; 428 jika tidak ada, 412 jika stale' };
const body = (schema, mediaType = 'application/json') => ({ required: true, content: { [mediaType]: { schema } } });
const op = (summary, schema, status = 200, extra = {}) => ({ summary, responses: { ...errors, [status]: response(schema) }, ...extra });
const path = (suffix) => `/api/v1${suffix}`;
const document = {
  openapi: '3.1.0', info: { title: 'BNI Sesi 29 · REST MVC Demo', version: '1.0.0', description: 'Identitas demo publik; data di memory. Bukan sistem perbankan production.' },
  servers: [{ url: 'http://127.0.0.1:3029' }], security: [{ demoBearer: [] }],
  paths: {
    '/health': { get: { ...op('Health demo', { type: 'object' }), security: [] } },
    [path('/customers')]: {
      get: op('Petugas: daftar nasabah', page(ref('Customer')), 200, { parameters: pagination }),
      post: op('Petugas: buat nasabah', ref('Customer'), 201, { requestBody: body(ref('CustomerInput')) }),
    },
    [path('/customers/{id}')]: {
      parameters: [identifier],
      get: { ...op('Owner/petugas: detail nasabah', ref('Customer'), 200, { parameters: [{ in: 'header', name: 'If-None-Match', schema: { type: 'string' } }] }), responses: { ...errors, 200: { ...response(ref('Customer')), headers: { ETag: { schema: { type: 'string' } }, 'Cache-Control': { schema: { const: 'private, no-cache' } } } }, 304: { description: 'Representation tidak berubah, tanpa body' } } },
      put: op('Petugas: replace seluruh representation', ref('Customer'), 200, { parameters: [ifMatch], requestBody: body(ref('CustomerInput')) }),
      patch: op('Petugas: JSON Merge Patch; phone null menghapus field', ref('Customer'), 200, { parameters: [ifMatch], requestBody: body(ref('CustomerPatch'), 'application/merge-patch+json') }),
      delete: op('Petugas: hapus nasabah tanpa rekening', null, 204),
    },
    [path('/customers/{id}/accounts')]: {
      parameters: [identifier], get: op('Owner/petugas: daftar rekening', collection(ref('Account'))),
      post: op('Petugas: buka rekening untuk nasabah aktif', ref('Account'), 201, { requestBody: body({ type: 'object', additionalProperties: false, required: ['type'], properties: { type: { enum: ['SAVINGS', 'CURRENT'] } } }) }),
    },
    [path('/accounts/{id}')]: { parameters: [identifier], get: op('Owner/petugas: detail rekening masked', ref('Account')),
      patch: op('Petugas: hanya boleh mengubah status', ref('Account'), 200, { requestBody: body({ type: 'object', additionalProperties: false, required: ['status'], properties: { status: { enum: ['ACTIVE', 'BLOCKED'] } } }, 'application/merge-patch+json') }) },
    [path('/accounts/{id}/transactions')]: { parameters: [identifier], get: op('Owner/petugas: mutasi dengan urutan deterministik', page(ref('Transaction')), 200, { parameters: [...pagination, ...['from', 'to'].map((name) => ({ name, in: 'query', schema: { type: 'string', format: 'date' } }))] }) },
    [path('/transfers')]: { post: op('Transfer antar-rekening dummy; retry memakai key yang sama', ref('Transfer'), 201, { parameters: [{ in: 'header', name: 'Idempotency-Key', required: true, schema: { type: 'string', minLength: 1, maxLength: 100 } }], requestBody: body(ref('TransferInput')) }) },
    [path('/transfers/{id}')]: { parameters: [identifier], get: op('Owner sumber/petugas: hasil transfer', ref('Transfer')) },
  }, components: { schemas, securitySchemes: { demoBearer: { type: 'http', scheme: 'bearer', description: 'Token demo-staff atau demo-customer-7; bukan JWT atau authentication production' } } },
};
for (const item of Object.values(document.paths)) for (const [method, operation] of Object.entries(item)) {
  if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
  if (operation.responses[201]) operation.responses[201].headers = { Location: { schema: { type: 'string' } } };
}
document.paths[path('/transfers')].post.responses[201].headers['Idempotency-Replayed'] = { schema: { type: 'string', enum: ['true', 'false'] } };
await writeFile(new URL('../openapi.json', import.meta.url), `${JSON.stringify(document, null, 2)}\n`);
