export class DomainError extends Error {
  constructor(code, message = code) { super(message); this.name = 'DomainError'; this.code = code; }
}
export const fail = (code, message) => { throw new DomainError(code, message); };
