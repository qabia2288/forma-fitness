import test from "node:test";
import assert from "node:assert/strict";
import initSqlJs from "sql.js";
import { snapshotDatabase, SnapshotConflict, type SnapshotStore } from "../src/data/snapshotDatabase.ts";

test("web database persists a transaction, reads another device's edits and rolls back errors", async () => {
  const sql = await initSqlJs();
  let revision = 0, bytes: Uint8Array | null = null;
  let fail = false;
  const store: SnapshotStore = {
    async read() { return { revision, bytes }; },
    async write(before, next) {
      if (fail) throw new Error("offline");
      if (before !== revision) throw new SnapshotConflict();
      revision++; bytes = next;
    },
  };
  const a = snapshotDatabase(sql, store), b = snapshotDatabase(sql, store);
  await a.execAsync("CREATE TABLE entries(id TEXT PRIMARY KEY, ml INTEGER)");
  await a.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync("INSERT INTO entries VALUES(?,?)", "one", 250);
    await tx.runAsync("INSERT INTO entries VALUES(?,?)", "two", 500);
  });
  assert.equal((await b.getFirstAsync<{ total: number }>("SELECT sum(ml) AS total FROM entries"))?.total, 750);
  const readVersion = revision;
  await b.withExclusiveTransactionAsync(async (tx) => { await tx.getAllAsync("SELECT * FROM entries"); });
  assert.equal(revision, readVersion, "read-only refresh must not upload or change revision");
  await assert.rejects(a.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync("INSERT INTO entries VALUES(?,?)", "rollback", 400);
    throw new Error("invalid input");
  }));
  assert.equal(await b.getFirstAsync("SELECT * FROM entries WHERE id='rollback'"), null);
  fail = true;
  await assert.rejects(a.runAsync("INSERT INTO entries VALUES(?,?)", "offline", 100), /offline/);
  fail = false;
  assert.equal(await b.getFirstAsync("SELECT * FROM entries WHERE id='offline'"), null);
});

test("two devices cannot silently overwrite a newer diary", async () => {
  const sql = await initSqlJs();
  let revision = 0, bytes: Uint8Array | null = null;
  const store: SnapshotStore = {
    async read() { return { revision, bytes }; },
    async write(before, next) { if (before !== revision) throw new SnapshotConflict(); revision++; bytes = next; },
  };
  const a = snapshotDatabase(sql, store), b = snapshotDatabase(sql, store);
  await a.execAsync("CREATE TABLE records(value INTEGER)");
  let release!: () => void;
  let started!: () => void;
  const waiting = new Promise<void>((r) => { release = r; });
  const ready = new Promise<void>((r) => { started = r; });
  const pending = a.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync("INSERT INTO records VALUES(1)"); started(); await waiting;
  });
  await ready;
  await b.runAsync("INSERT INTO records VALUES(2)");
  release();
  await assert.rejects(pending, SnapshotConflict);
  assert.deepEqual(await a.getAllAsync("SELECT * FROM records"), [{ value: 2 }]);
});
