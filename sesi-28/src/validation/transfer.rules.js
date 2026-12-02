// PPT slide 30: satu rule per field, tipe diperiksa sebelum format.
export const transferRules = {
  to: (value) => typeof value === 'string' && /^\d{10}$/.test(value),
  amount: (value) => Number.isSafeInteger(value) && value > 0,
  note: (value) => value === undefined || (typeof value === 'string' && value.length <= 100),
};
