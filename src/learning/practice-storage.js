const prefix = "yu-sokai-ltaplus-v2-";
const ownDatabase = /^yu-sokai-ltaplus-v2-(?:mod|project|save)-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;

function deleteDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function withPracticeStore(kind, signal, callback) {
  signal?.throwIfAborted();
  if (!globalThis.indexedDB?.databases || !globalThis.navigator?.locks) throw new Error("Temporary practice storage is unavailable");
  const name = prefix + kind + "-" + crypto.randomUUID();
  if (!ownDatabase.test(name)) throw new TypeError("Invalid practice storage owner");
  return navigator.locks.request(name, { signal }, async () => {
    signal?.throwIfAborted();
    try {
      return await callback(name);
    } finally {
      await deleteDatabase(name);
    }
  });
}

export async function reapAbandonedPracticeDatabases() {
  if (!globalThis.indexedDB?.databases || !globalThis.navigator?.locks) return;
  const databases = await indexedDB.databases();
  await Promise.all(databases.flatMap(({ name }) => ownDatabase.test(name) ? [
    navigator.locks.request(name, { ifAvailable: true }, lock => lock && deleteDatabase(name))
  ] : []));
}
