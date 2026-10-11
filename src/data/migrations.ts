import type { SQLiteDatabase } from 'expo-sqlite';
export const SCHEMA_VERSION = 3;
export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  await db.withExclusiveTransactionAsync(async tx => {
    const version = (await tx.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
    if (version > SCHEMA_VERSION) throw new Error('База создана более новой версией приложения. Обновите Forma.');
    if (version < 1) await tx.execAsync(`
      CREATE TABLE workouts(id TEXT PRIMARY KEY, local_day TEXT NOT NULL, payload TEXT NOT NULL);
      CREATE UNIQUE INDEX one_active_workout ON workouts((1)) WHERE json_extract(payload, '$.status') = 'active';
      CREATE TABLE reward_events(id TEXT PRIMARY KEY, source_id TEXT NOT NULL UNIQUE, local_day TEXT NOT NULL, matter INTEGER NOT NULL CHECK(matter>=0));
      CREATE TABLE outbox(id TEXT PRIMARY KEY, entity_id TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL);
      PRAGMA user_version=1;`);
    if (version < 2) await tx.execAsync(`
      CREATE TABLE diary_days(local_day TEXT PRIMARY KEY, payload TEXT NOT NULL);
      CREATE TABLE settings(key TEXT PRIMARY KEY, payload TEXT NOT NULL);
      CREATE TABLE daily_energy(local_day TEXT PRIMARY KEY, amount INTEGER NOT NULL CHECK(amount BETWEEN 0 AND 60));
      PRAGMA user_version=2;`);
    if (version < 3) await tx.execAsync(`CREATE TABLE weight_entries(local_day TEXT PRIMARY KEY, kg REAL NOT NULL CHECK(kg BETWEEN 20 AND 500), recorded_at TEXT NOT NULL); PRAGMA user_version=3;`);
  });
}
