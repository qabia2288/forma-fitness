import initSqlJs from "sql.js";
import type { SQLiteDatabase } from "expo-sqlite";
import { snapshotDatabase } from "./snapshotDatabase";
import { cloudSnapshotStore } from "./cloudSnapshotStore";
import { guestSnapshotStore } from "./guestSnapshotStore";
export type { SQLiteDatabase } from "expo-sqlite";
let engine: ReturnType<typeof initSqlJs> | undefined;
export async function openDatabaseAsync(name: string): Promise<SQLiteDatabase> {
  const scope = name === "forgerealms-guest-v1.db" ? "guest" : name.replace(/^forma-account-/, "").replace(/\.db$/, "");
  const sql = await (engine ??= initSqlJs({ locateFile: () => "/sql-wasm-browser.wasm" }).catch((error) => { engine = undefined; throw error; }));
  return snapshotDatabase(sql, scope === "guest" ? guestSnapshotStore() : cloudSnapshotStore(scope)) as unknown as SQLiteDatabase;
}
