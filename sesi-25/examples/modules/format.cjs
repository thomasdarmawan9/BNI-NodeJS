const fmt = new Intl.NumberFormat('id-ID');
function formatRupiah(amount) { return `Rp ${fmt.format(amount)}`; }
module.exports = { formatRupiah };
