export const CURRENCY = 'IDR';
export function toMinorUnit(rupiah) { return Math.round(rupiah * 100); }
export default class Money {
  constructor(rupiah) { this.rupiah = rupiah; }
}
