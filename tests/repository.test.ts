import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { codeLoader } from './loadCode.ts';

test('repository persists, retries idempotently, rolls back collisions, and preserves daily cap', async () => {
  const repo = await codeLoader()<typeof import('../src/data/database')>('../src/data/database.ts');
  const w = await repo.startWorkout();
  assert.equal((await repo.startWorkout()).id, w.id);
  const input = { id: randomUUID(), exerciseId: 'bench', loadKg: 60, reps: 10, rpe: 8, kind: 'working' as const, techniqueOK: true, pain: false };
  const first = await repo.saveSet(w.id, input);
  assert.equal(first.workout.sets.length, 1);
  assert.equal(first.award, 14);
  assert.equal((await repo.saveSet(w.id, input)).award, 0);
  assert.equal((await repo.loadActive())!.sets.length, 1);
  await assert.rejects(repo.saveSet(w.id, { ...input, reps: 11 }));
  assert.equal(await repo.matterBalance(), 14);
  await repo.finishWorkout(w.id, 8);
  assert.equal(await repo.loadActive(), null);
  const second = await repo.startWorkout();
  await assert.rejects(repo.saveSet(second.id, input)); // same source id in another workout
  assert.equal((await repo.loadActive())!.sets.length, 0); // UPDATE rolled back with failed ledger INSERT
  assert.equal(await repo.matterBalance(), 14);
  const next = await repo.saveSet(second.id, { ...input, id: randomUUID() });
  assert.equal(next.award, 6); // sqrt on cumulative 1200, not another +14
  for (let i = 0; i < 20; i++) await repo.saveSet(second.id, { ...input, id: randomUUID(), loadKg: 1000, reps: 100 });
  assert.equal(await repo.matterBalance(), 200);
});
