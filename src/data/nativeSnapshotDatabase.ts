import type { SQLiteDatabase, SQLiteBindValue } from 'expo-sqlite';
import type { SnapshotStore } from './snapshotDatabase';

export type SnapshotConnection = Pick<SQLiteDatabase, 'getAllAsync' | 'getFirstAsync' | 'runAsync' | 'execAsync' | 'serializeAsync' | 'closeAsync'>;

/** One isolated in-memory connection per operation; cloud CAS is the commit point. */
export function nativeSnapshotDatabase(open: (bytes: Uint8Array | null) => Promise<SnapshotConnection>, store: SnapshotStore) {
  let tail: Promise<unknown> = Promise.resolve();
  function queue<T>(work: () => Promise<T>) {
    const next = tail.then(work); tail = next.catch(() => {}); return next;
  }
  async function execute<T>(work: (tx: ReturnType<typeof connection>) => Promise<T>) {
    const before = await store.read();
    const db = await open(before.bytes);
    const dirty = { value: false };
    try {
      await db.execAsync('BEGIN');
      const result = await work(connection(db, dirty));
      await db.execAsync('COMMIT');
      if (dirty.value) await store.write(before.revision, await db.serializeAsync());
      return result;
    } finally { await db.closeAsync(); }
  }
  function connection(db: SnapshotConnection, dirty: {value: boolean}) {
    return {
      getAllAsync<T>(query: string, ...params: SQLiteBindValue[]) { return db.getAllAsync<T>(query, ...params); },
      getFirstAsync<T>(query: string, ...params: SQLiteBindValue[]) { return db.getFirstAsync<T>(query, ...params); },
      async runAsync(query: string, ...params: SQLiteBindValue[]) { const result = await db.runAsync(query, ...params); dirty.value = true; return result; },
      async execAsync(query: string) {
        const clean = query.replace(/PRAGMA journal_mode=WAL;/gi, '');
        if (!clean.trim()) return;
        await db.execAsync(clean);
        if (!/^\s*PRAGMA foreign_keys=ON;?\s*$/i.test(clean)) dirty.value = true;
      },
    };
  }
  return {
    getAllAsync<T>(query: string, ...params: SQLiteBindValue[]) { return queue(() => execute(tx => tx.getAllAsync<T>(query, ...params))); },
    getFirstAsync<T>(query: string, ...params: SQLiteBindValue[]) { return queue(() => execute(tx => tx.getFirstAsync<T>(query, ...params))); },
    runAsync(query: string, ...params: SQLiteBindValue[]) { return queue(() => execute(tx => tx.runAsync(query, ...params))); },
    execAsync(query: string) { return queue(() => execute(tx => tx.execAsync(query))); },
    withExclusiveTransactionAsync(work: (tx: ReturnType<typeof connection>) => Promise<void>) { return queue(() => execute(work)); },
  };
}
