console.log('CJS: sync');
process.nextTick(() => console.log('CJS: nextTick'));
Promise.resolve().then(() => console.log('CJS: promise'));
queueMicrotask(() => console.log('CJS: microtask'));
