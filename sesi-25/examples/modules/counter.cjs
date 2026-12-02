let total = 0;
function tambah() { total += 1; }
// total disalin saat object dibuat; bukan berarti semua export CJS selalu salinan.
module.exports = { total, tambah, getTotal: () => total };
