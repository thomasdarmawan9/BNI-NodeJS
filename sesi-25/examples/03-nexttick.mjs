// PPT slide 17: konteks microtask dibuat eksplisit dengan top-level await.
// Ini menjaga demo tetap konsisten ketika jalur loading ESM berbeda antar-runtime.
await Promise.resolve();

console.log('ESM: sync');
process.nextTick(() => console.log('ESM: nextTick'));
Promise.resolve().then(() => console.log('ESM: promise'));
queueMicrotask(() => console.log('ESM: microtask'));
