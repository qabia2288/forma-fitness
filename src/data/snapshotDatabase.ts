import type { Database, SqlJsStatic, SqlValue } from "sql.js";

export type Snapshot = { revision: number; bytes: Uint8Array | null };
export interface SnapshotStore {
  read(): Promise<Snapshot>;
  // Must atomically compare the revision. Never overwrite a newer device's data.
  write(previous: number, bytes: Uint8Array): Promise<void>;
}
export class SnapshotConflict extends Error {
  constructor() { super("Дневник изменился на другом устройстве. Обновите экран и повторите действие."); }
}
export function snapshotDatabase(sql: SqlJsStatic, store: SnapshotStore) {
  let tail: Promise<unknown> = Promise.resolve();
  function queue<T>(work: () => Promise<T>): Promise<T> {
    const next = tail.then(work);
    tail = next.catch(() => {});
    return next;
  }
  function connection(db: Database, dirty: { value: boolean }) {
    return {
      async getAllAsync<T>(query: string, ...params: SqlValue[]): Promise<T[]> {
        const stmt = db.prepare(query);
        try {
          stmt.bind(params);
          const rows: T[] = [];
          while (stmt.step()) rows.push(stmt.getAsObject() as T);
          return rows;
        } finally { stmt.free(); }
      },
      async getFirstAsync<T>(query: string, ...params: SqlValue[]): Promise<T | null> {
        return (await this.getAllAsync<T>(query, ...params))[0] ?? null;
      },
      async runAsync(query: string, ...params: SqlValue[]) {
        db.run(query, params);
        dirty.value = true;
        return { changes: db.getRowsModified(), lastInsertRowId: Number(db.exec("SELECT last_insert_rowid()")[0]?.values[0][0] ?? 0) };
      },
      async execAsync(query: string) {
        // WAL is a native-file optimization; snapshots use in-memory SQLite.
        const clean = query.replace(/PRAGMA journal_mode=WAL;/gi, "");
        db.exec(clean);
        if (!/^\s*PRAGMA foreign_keys=ON;?\s*$/i.test(clean) && clean.trim()) dirty.value = true;
      },
    };
  }
  async function execute<T>(work: (tx: ReturnType<typeof connection>) => Promise<T>) {
    const before = await store.read();
    const db = before.bytes ? new sql.Database(before.bytes) : new sql.Database();
    const dirty = { value: false };
    try {
      db.run("BEGIN");
      const result = await work(connection(db, dirty));
      db.run("COMMIT");
      if (dirty.value) await store.write(before.revision, db.export());
      return result;
    } finally { db.close(); }
  }
  return {
    getAllAsync<T>(query: string, ...params: SqlValue[]) { return queue(() => execute((tx) => tx.getAllAsync<T>(query, ...params))); },
    getFirstAsync<T>(query: string, ...params: SqlValue[]) { return queue(() => execute((tx) => tx.getFirstAsync<T>(query, ...params))); },
    runAsync(query: string, ...params: SqlValue[]) { return queue(() => execute((tx) => tx.runAsync(query, ...params))); },
    execAsync(query: string) { return queue(() => execute((tx) => tx.execAsync(query))); },
    withExclusiveTransactionAsync(work: (tx: ReturnType<typeof connection>) => Promise<void>) { return queue(() => execute(work)); },
  };
}
