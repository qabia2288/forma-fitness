import * as SQLite from 'expo-sqlite';
import { nativeSnapshotDatabase } from './nativeSnapshotDatabase';
import { cloudSnapshotStore } from './cloudSnapshotStore';
export type { SQLiteDatabase } from "expo-sqlite";

export async function openDatabaseAsync(name: string): Promise<SQLite.SQLiteDatabase> {
  if (name === 'forgerealms-guest-v1.db') return SQLite.openDatabaseAsync(name);
  const match = /^forma-account-([A-Za-z0-9_-]{1,128})\.db$/.exec(name);
  if (!match) throw new Error('Неверный аккаунт');
  const open = (bytes: Uint8Array | null) => bytes
    ? SQLite.deserializeDatabaseAsync(bytes, {useNewConnection: true})
    : SQLite.openDatabaseAsync(':memory:', {useNewConnection: true});
  return nativeSnapshotDatabase(open, cloudSnapshotStore(match[1])) as unknown as SQLite.SQLiteDatabase;
}
