import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { codeLoader } from './loadCode.ts';
import { useFile, wrapDatabase } from './sqlite-node.ts';
import { healthWindows, parseDay } from '../src/domain/day.ts';
import { importHealthDay } from '../src/health/importDay.ts';
import { emptyDay, mergeHealth, waterTotal, mealTotals } from '../src/domain/diary.ts';
import type { HealthAdapter, HealthSnapshot } from '../src/health/types.ts';
import type { SQLiteDatabase } from 'expo-sqlite';
const day = '2026-01-02';
const snapshot = (steps = 6000, at = '2026-01-02T12:00:00Z'): HealthSnapshot => ({ provider: 'healthconnect', capturedAt: at, steps: { value: steps, status: 'available' }, sleepMinutes: { value: 450, status: 'available' }, activeKcal: { value: 250, status: 'available' } });

test('health merging preserves prior data on denial without treating it as current', () => {
  const first = mergeHealth(emptyDay(day, 'Europe/Warsaw'), snapshot());
  const updated = mergeHealth(first, { ...snapshot(6000, '2026-01-02T13:00:00Z'), steps: { value: null, status: 'denied' } });
  assert.equal(updated.steps.value, 6000); assert.equal(updated.steps.status, 'denied'); assert.equal(updated.steps.recordedAt, first.steps.recordedAt);
  assert.equal(mergeHealth(updated, snapshot(1000, '2026-01-02T11:00:00Z')).steps.value, 6000);
});
test('import energy is idempotent, corrections reverse allocation, failures do not mint', async () => {
  const repo = await codeLoader()<typeof import('../src/data/diaryRepository')>('../src/data/diaryRepository.ts');
  await repo.applyHealth(day, snapshot()); await repo.applyHealth(day, snapshot());
  assert.equal((await repo.loadRealm(day)).energy, 30);
  await repo.applyHealth(day, snapshot(4000, '2026-01-02T13:00:00Z'));
  assert.equal((await repo.loadRealm(day)).energy, 20);
  await repo.applyHealth(day, snapshot(20000)); // late result, ignored
  assert.equal((await repo.loadRealm(day)).energy, 20);
  await repo.applyHealth(day, { ...snapshot(0, '2026-01-02T14:00:00Z'), steps: { value: null, status: 'denied' } });
  assert.equal((await repo.loadRealm(day)).energy, 20);
  await assert.rejects(repo.applyHealth(day, snapshot(-1, '2026-01-02T15:00:00Z')));
  assert.equal((await repo.loadRealm(day)).day.steps.status, 'denied');
  await repo.applyHealth(day, snapshot(0, '2026-01-02T16:00:00Z'));
  assert.equal((await repo.loadRealm(day)).energy, 0);
});
test('water is serialized, duplicate event IDs are idempotent, delete reverses totals', async () => {
  const repo = await codeLoader()<typeof import('../src/data/diaryRepository')>('../src/data/diaryRepository.ts');
  await Promise.all(Array.from({ length: 10 }, (_, i) => repo.addWater(day, { id: `w${i}`, ml: 100, createdAt: snapshot().capturedAt })));
  await repo.addWater(day, { id: 'w1', ml: 100, createdAt: snapshot().capturedAt });
  assert.equal(waterTotal((await repo.loadRealm(day)).day), 1000);
  await assert.rejects(repo.addWater(day, { id: 'w1', ml: 200, createdAt: snapshot().capturedAt }));
  await repo.deleteEntry(day, 'water', 'w1'); assert.equal(waterTotal((await repo.loadRealm(day)).day), 900);
});
test('clear activity removes energy but keeps water, nutrition and check-in', async () => {
  const repo = await codeLoader()<typeof import('../src/data/diaryRepository')>('../src/data/diaryRepository.ts');
  await repo.applyHealth(day, snapshot());
  await repo.addWater(day, { id: 'water', ml: 250, createdAt: snapshot().capturedAt });
  await repo.addMeal(day, { id: 'meal', name: 'Обед', kcal: 500, proteinG: 30, fatG: 20, carbsG: 50, createdAt: snapshot().capturedAt });
  await repo.saveCheckIn(day, { energy: 6, soreness: 2, pain: false, createdAt: snapshot().capturedAt });
  await repo.clearActivity(day);
  const saved = await repo.loadRealm(day);
  assert.equal(saved.energy, 0); assert.equal(saved.day.steps.value, null);
  assert.equal(waterTotal(saved.day), 250); assert.equal(mealTotals(saved.day).kcal, 500); assert.equal(saved.day.checkIn?.energy, 6);
});
test('manual zero and missing field remain distinct; goals and source persist', async () => {
  const repo = await codeLoader()<typeof import('../src/data/diaryRepository')>('../src/data/diaryRepository.ts');
  await repo.saveManualActivity(day, { steps: 0, sleepMinutes: 450 });
  await repo.saveManualActivity(day, { steps: 2000 });
  await repo.saveGoals({ steps: 5000, waterMl: null }); await repo.saveSleepSource('watch');
  const saved = await repo.loadRealm(day);
  assert.equal(saved.day.sleepMinutes.value, 450); assert.equal(saved.day.steps.source, 'manual');
  assert.equal(saved.energy, 10); assert.deepEqual(saved.goals, { steps: 5000, waterMl: null }); assert.equal(saved.sleepSource, 'watch');
  await assert.rejects(repo.saveManualActivity(day, {}));
});
test('migration upgrades v1 without losing workouts or matter and rejects newer databases', async () => {
  const { migrate } = await codeLoader()<typeof import('../src/data/migrations')>('../src/data/migrations.ts');
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE workouts(id TEXT,payload TEXT); CREATE TABLE reward_events(matter INTEGER); INSERT INTO workouts VALUES('w','saved'); INSERT INTO reward_events VALUES(42); PRAGMA user_version=1;");
  const adapter = wrapDatabase(db) as unknown as SQLiteDatabase;
  await migrate(adapter); await migrate(adapter);
  assert.equal((db.prepare('SELECT payload FROM workouts').get() as { payload: string }).payload, 'saved');
  assert.equal((db.prepare('SELECT matter FROM reward_events').get() as { matter: number }).matter, 42);
  assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 3);
  db.exec('PRAGMA user_version=4'); await assert.rejects(migrate(adapter)); db.close();
});
test('diary survives closing the database and reloading the actual module graph', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'forgerealms-test-'));
  useFile(join(folder, 'diary.db'));
  try {
    const load = codeLoader();
    const repo = await load<typeof import('../src/data/diaryRepository')>('../src/data/diaryRepository.ts');
    const database = await load<typeof import('../src/data/database')>('../src/data/database.ts');
    await repo.addWater(day, { id: 'persist', ml: 250, createdAt: snapshot().capturedAt });
    await repo.saveManualActivity(day, { steps: 6000 });
    await (await database.database()).closeAsync();
    const reload = codeLoader();
    const restored = await reload<typeof import('../src/data/diaryRepository')>('../src/data/diaryRepository.ts');
    const state = await restored.loadRealm(day);
    assert.equal(waterTotal(state.day), 250); assert.equal(state.energy, 30);
    const reopenedDB = await reload<typeof import('../src/data/database')>('../src/data/database.ts');
    await (await reopenedDB.database()).closeAsync();
  } finally { useFile(':memory:'); rmSync(folder, { recursive: true, force: true }); }
});
test('health import uses explicit authorization only and persists partial status', async () => {
  let authorizations = 0; let persisted: HealthSnapshot | undefined;
  const partial = { ...snapshot(), sleepMinutes: { value: null, status: 'denied' as const } };
  const adapter: HealthAdapter = { async authorize() { authorizations++; return false; }, async read() { return partial; } };
  await importHealthDay(adapter, day, null, false, async (_day, s) => { persisted = s; });
  assert.equal(authorizations, 0); assert.equal(persisted?.sleepMinutes.status, 'denied');
  await importHealthDay(adapter, day, null, true, async () => {}); assert.equal(authorizations, 1);
});
test('local day windows handle Warsaw DST and reject invalid/future dates', () => {
  const before = process.env.TZ; process.env.TZ = 'Europe/Warsaw';
  try {
    const spring = healthWindows('2026-03-29', new Date('2026-12-01T12:00:00Z'));
    const autumn = healthWindows('2026-10-25', new Date('2026-12-01T12:00:00Z'));
    assert.equal((spring.day.end.getTime() - spring.day.start.getTime()) / 3600000, 23);
    assert.equal((autumn.day.end.getTime() - autumn.day.start.getTime()) / 3600000, 25);
    assert.throws(() => parseDay('2026-02-30'));
    assert.throws(() => healthWindows('2026-10-03', new Date('2026-10-02T12:00:00Z')));
  } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; }
});
