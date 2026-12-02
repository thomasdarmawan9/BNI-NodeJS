const idr = new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
});
export const formatRupiah = (value) => idr.format(value);
export const maskAccount = (value) => value.slice(-4).padStart(value.length, '*');
