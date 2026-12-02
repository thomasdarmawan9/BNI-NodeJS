const idr = new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
});

export const formatRupiah = (amount) => idr.format(amount);

export function maskAccount(accountNo) {
  if (typeof accountNo !== 'string' || !/^\d{10,16}$/.test(accountNo)) {
    throw new TypeError('Nomor rekening harus berupa string 10-16 digit');
  }
  return accountNo.slice(-4).padStart(accountNo.length, '*');
}
