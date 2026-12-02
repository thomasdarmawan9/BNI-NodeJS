console.log('ESM: sync');
process.nextTick(() => console.log('ESM: nextTick'));
Promise.resolve().then(() => console.log('ESM: promise'));
queueMicrotask(() => console.log('ESM: microtask'));
