// CJS memakai ESM melalui dynamic import (Promise).
module.exports = async function loadMoney() {
  return import('./money.js');
};
