import { SnapshotConflict, type SnapshotStore } from "./snapshotDatabase";

let opening: Promise<IDBDatabase> | undefined;
function open() {
  return opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("forma-local-diary-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("diaries");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { opening = undefined; reject(new Error("Браузер не разрешает сохранять дневник.")); };
  });
}
export function guestSnapshotStore(): SnapshotStore {
  return {
    async read() {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("diaries", "readonly");
        const request = tx.objectStore("diaries").get("guest");
        request.onsuccess = () => resolve(request.result ?? { revision: 0, bytes: null });
        request.onerror = () => reject(new Error("Не удалось открыть гостевой дневник."));
      });
    },
    async write(previous, bytes) {
      const db = await open();
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction("diaries", "readwrite");
        const store = tx.objectStore("diaries");
        const read = store.get("guest");
        let conflict = false;
        read.onsuccess = () => {
          if ((read.result?.revision ?? 0) !== previous) { conflict = true; tx.abort(); return; }
          store.put({ revision: previous + 1, bytes }, "guest");
        };
        tx.oncomplete = () => resolve();
        tx.onabort = tx.onerror = () => reject(conflict ? new SnapshotConflict() : new Error("Не удалось сохранить гостевой дневник."));
      });
    },
  };
}
