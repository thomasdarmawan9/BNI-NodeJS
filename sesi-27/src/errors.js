// Error domain tidak bergantung pada Express atau res.
export class NotFoundError extends Error {
  constructor(what) { super(`${what}_NOT_FOUND`); this.name = 'NotFoundError'; }
}
export class BusinessError extends Error {
  constructor(code) { super(code); this.name = 'BusinessError'; }
}
export class InputError extends Error {
  constructor(code) { super(code); this.name = 'InputError'; }
}
