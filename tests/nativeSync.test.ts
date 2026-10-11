import test from 'node:test';
import assert from 'node:assert/strict';
import initSqlJs from 'sql.js';
import { codeLoader } from './loadCode.ts';
import type { SnapshotConnection } from '../src/data/nativeSnapshotDatabase.ts';
import type { SnapshotStore } from '../src/data/snapshotDatabase.ts';

async function setup() {
  const sql = await initSqlJs();
  const load = codeLoader();
  const native = await load<typeof import('../src/data/nativeSnapshotDatabase')>('../src/data/nativeSnapshotDatabase.ts');
  const web = await load<typeof import('../src/data/snapshotDatabase')>('../src/data/snapshotDatabase.ts');
  let bytes: Uint8Array | null = null, revision = 0, closed = 0, fail = false;
  const store: SnapshotStore = {
    async read() { return {revision, bytes: bytes?.slice() ?? null}; },
    async write(previous, next) { if (fail) throw new Error('offline'); if (previous !== revision) throw new web.SnapshotConflict(); bytes = next.slice(); revision++; },
  };
  const open = async (before: Uint8Array | null): Promise<SnapshotConnection> => {
    const db = before ? new sql.Database(before) : new sql.Database();
    const rows = (query: string, params: unknown[]) => {
      const stmt = db.prepare(query);
      try { stmt.bind(params as (string | number | null)[]); const result: Record<string, unknown>[] = []; while (stmt.step()) result.push(stmt.getAsObject()); return result; }
      finally { stmt.free(); }
    };
    return {
      async getAllAsync(query: string, ...params: unknown[]) { return rows(query, params); },
      async getFirstAsync(query: string, ...params: unknown[]) { return rows(query, params)[0] ?? null; },
      async runAsync(query: string, ...params: unknown[]) { db.run(query, params as (string | number | null)[]); return {changes: db.getRowsModified(), lastInsertRowId: 0}; },
      async execAsync(query: string) { db.exec(query); },
      async serializeAsync() { return db.export(); },
      async closeAsync() { db.close(); closed++; },
    } as SnapshotConnection;
  };
  return {native: native.nativeSnapshotDatabase(open, store), web: web.snapshotDatabase(sql, store), store, setFail: (value: boolean) => { fail = value; }, getClosed: () => closed};
}

test('native and web adapters exchange the same SQLite snapshot across devices', async () => {
  const s = await setup();
  await s.web.execAsync('CREATE TABLE records(id TEXT PRIMARY KEY, value INTEGER)');
  await s.native.withExclusiveTransactionAsync(async tx => { await tx.runAsync('INSERT INTO records VALUES(?,?)', 'phone', 40); });
  assert.equal((await s.web.getFirstAsync<{value: number}>('SELECT value FROM records WHERE id=?', 'phone'))?.value, 40);
  await s.web.runAsync('INSERT INTO records VALUES(?,?)', 'browser', 12);
  assert.equal((await s.native.getFirstAsync<{value: number}>('SELECT value FROM records WHERE id=?', 'browser'))?.value, 12);
  assert.equal(s.getClosed(), 2);
});

test('native cloud commit rejects stale-device writes and does not retain failed or offline mutations', async () => {
  const s = await setup();
  await s.web.execAsync('CREATE TABLE records(id TEXT PRIMARY KEY, value INTEGER)');
  await assert.rejects(s.native.withExclusiveTransactionAsync(async tx => {
    await tx.runAsync('INSERT INTO records VALUES(?,?)', 'stale', 1);
    await s.web.runAsync('INSERT INTO records VALUES(?,?)', 'newer', 2);
  }), /другом устройстве/);
  assert.deepEqual((await s.web.getAllAsync<{id: string}>('SELECT id FROM records')).map(r => r.id), ['newer']);
  await assert.rejects(s.native.withExclusiveTransactionAsync(async tx => { await tx.runAsync('INSERT INTO records VALUES(?,?)', 'bad', 3); throw new Error('invalid'); }), /invalid/);
  s.setFail(true);
  await assert.rejects(s.native.runAsync('INSERT INTO records VALUES(?,?)', 'offline', 4), /offline/);
  s.setFail(false);
  assert.equal((await s.native.getAllAsync('SELECT * FROM records')).length, 1);
});

test('native transaction queue survives failure and serializes concurrent writes', async () => {
  const s = await setup();
  await s.native.execAsync('PRAGMA journal_mode=WAL; CREATE TABLE records(id INTEGER PRIMARY KEY, value INTEGER)');
  await Promise.all(Array.from({length: 8}, (_, i) => s.native.runAsync('INSERT INTO records VALUES(?,?)', i, i)));
  assert.equal((await s.web.getAllAsync('SELECT * FROM records')).length, 8);
  const before = (await s.store.read()).revision;
  await s.native.execAsync('PRAGMA foreign_keys=ON;');
  assert.equal((await s.store.read()).revision, before);
});

test('cloud base64 transport is portable without browser globals and preserves chunk boundaries', async () => {
  const d = await codeLoader()<typeof import('../src/domain/base64')>('../src/domain/base64.ts');
  for (const length of [0, 1, 2, 3, 12287, 12288, 12289, 50000]) {
    const bytes = Uint8Array.from({length}, (_, i) => i % 256);
    assert.equal(d.encodeBase64(bytes), Buffer.from(bytes).toString('base64'));
    assert.deepEqual(d.decodeBase64(d.encodeBase64(bytes)), bytes);
  }
  assert.throws(() => d.decodeBase64('not-valid'));
  assert.throws(() => d.decodeBase64('a==='));
});
