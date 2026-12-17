/*
 * Hands a .sim file from the launcher page (/headless) to the simulator in another tab: the launcher
 * stores it in IndexedDB and opens "/?open=headless", which loads it and deletes it.
 * IndexedDB rather than localStorage, whose few megabytes a large world goes past.
 */

const DB_NAME = "react-biosim";
const STORE = "pending-simulation";
const KEY = "pending";

export const OPEN_PARAM = "open";
export const OPEN_VALUE = "headless";

export type PendingSimulation = { name: string; text: string };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export function storePendingSimulation(simulation: PendingSimulation): Promise<IDBValidKey> {
  return withStore("readwrite", (store) => store.put(simulation, KEY));
}

/** The stored simulation, deleted from the store, or undefined if there is none */
export async function takePendingSimulation(): Promise<PendingSimulation | undefined> {
  const simulation = await withStore<PendingSimulation | undefined>("readonly", (store) => store.get(KEY));
  await withStore("readwrite", (store) => store.delete(KEY));
  return simulation;
}

export function simulatorUrl(): string {
  return `/?${OPEN_PARAM}=${OPEN_VALUE}`;
}
