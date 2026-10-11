// Real SQLite test adapter for Expo repository. Native bridge is still device-tested separately.
import { DatabaseSync } from 'node:sqlite';
let filename = ':memory:';
export function useFile(path: string) { filename = path; }
export async function openDatabaseAsync(_name: string) {
  return openDatabaseAt(filename);
}
export async function openDatabaseAt(path: string) {
  const db = new DatabaseSync(path);
  return wrapDatabase(db);
}
export function wrapDatabase(db: DatabaseSync) {
  const adapter = {
    async execAsync(sql: string) { db.exec(sql); },
    async getFirstAsync(sql: string, ...args: (string | number)[]) { return db.prepare(sql).get(...args) ?? null; },
    async getAllAsync(sql: string, ...args: (string | number)[]) { return db.prepare(sql).all(...args); },
    async runAsync(sql: string, ...args: (string | number)[]) { return db.prepare(sql).run(...args); },
  };
  return { ...adapter,
    async closeAsync() { db.close(); },
    async withExclusiveTransactionAsync(task: (tx: typeof adapter) => Promise<void>) {
      db.exec('BEGIN IMMEDIATE');
      try { await task(adapter); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}
