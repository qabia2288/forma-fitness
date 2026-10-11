import test from 'node:test';
import assert from 'node:assert/strict';
import { codeLoader } from './loadCode.ts';

async function fixture() {
  const load = codeLoader();
  const db = await load<typeof import('../src/data/database')>('../src/data/database.ts');
  const backup = await load<typeof import('../src/data/backupRepository')>('../src/data/backupRepository.ts');
  const diary = await load<typeof import('../src/data/diaryRepository')>('../src/data/diaryRepository.ts');
  const fitness = await load<typeof import('../src/data/fitnessRepository')>('../src/data/fitnessRepository.ts');
  const plans = await load<typeof import('../src/data/workoutPlansRepository')>('../src/data/workoutPlansRepository.ts');
  const scope = await load<typeof import('../src/auth/dataScope')>('../src/auth/dataScope.ts');
  const validate = await load<typeof import('../src/domain/backup')>('../src/domain/backup.ts');
  const w = await db.startWorkout('Тест', ['bench']);
  await db.saveSet(w.id, {id: 'set-one', exerciseId: 'bench', loadKg: 40, reps: 8, rpe: null, kind: 'working', pain: false, techniqueOK: true});
  await db.finishWorkout(w.id, null);
  await diary.addWater('2026-01-01', {id: 'water', ml: 250, createdAt: '2026-01-01T10:00:00Z'});
  await diary.addMeal('2026-01-01', {id: 'meal', name: 'Рис', kcal: 300, proteinG: null, fatG: null, carbsG: null, createdAt: '2026-01-01T10:00:00Z'});
  await fitness.saveWeight('2026-01-01', 77);
  await plans.saveWorkoutPlan({id: 'plan', title: 'План', exerciseIds: ['bench'], createdAt: '2026-01-01T10:00:00Z', updatedAt: '2026-01-01T10:00:00Z'});
  return {db, backup, diary, fitness, plans, scope, validate};
}

test('backup round-trip preserves journal, skips existing records and binds imported workouts to current account', async () => {
  const f = await fixture();
  const raw = await f.backup.exportBackup();
  const data = f.validate.parseBackup(raw);
  assert.equal(data.days[0].meals[0].kcal, 300);
  assert.equal(data.workouts[0].userId, 'backup');
  assert.equal(data.plans.length, 1);
  f.scope.setDataScope('target');
  await f.fitness.saveWeight('2026-01-01', 90);
  assert.deepEqual(await f.backup.restoreBackup(raw, 'target'), {added: 3, skipped: 1});
  assert.deepEqual(await f.backup.restoreBackup(raw, 'target'), {added: 0, skipped: 4});
  const restored = await f.fitness.loadFitness();
  assert.equal(restored.workouts[0].userId, 'target');
  assert.equal(restored.weights[0].kg, 90);
  assert.equal(restored.days[0].water[0].ml, 250);
  assert.equal((await f.plans.loadWorkoutPlans())[0].title, 'План');
  f.scope.setDataScope('guest');
  assert.equal((await f.fitness.loadFitness()).weights[0].kg, 77);
});

test('backup validates the entire file and strips unknown fields and credentials', async () => {
  const f = await fixture();
  const value = JSON.parse(await f.backup.exportBackup());
  value.password = 'do-not-export'; value.workouts[0].access_token = 'do-not-export';
  const clean = JSON.stringify(f.validate.parseBackup(JSON.stringify(value)));
  assert.ok(!clean.includes('do-not-export'));
  for (const corrupt of [
    {...value, version: 2}, {...value, weights: [{...value.weights[0], kg: -10}]},
    {...value, workouts: [value.workouts[0], value.workouts[0]]},
    {...value, days: [{...value.days[0], meals: [{...value.days[0].meals[0], kcal: '300'}]}]},
  ]) assert.throws(() => f.validate.parseBackup(JSON.stringify(corrupt)));
  assert.throws(() => f.validate.parseBackup('{invalid'));
  assert.throws(() => f.validate.parseBackup(' '.repeat(f.validate.MAX_BACKUP_BYTES + 1)));
});

test('restore rollback protects existing diary on set conflict, active workout and changed scope', async () => {
  const f = await fixture();
  const raw = await f.backup.exportBackup();
  const value = f.validate.parseBackup(raw);
  const existing = {...value.workouts[0], id: 'existing', sets: value.workouts[0].sets.map(s => ({...s, workoutId: 'existing'}))};
  f.scope.setDataScope('target');
  await f.db.writeTransaction(async tx => { await tx.runAsync('INSERT INTO workouts VALUES(?,?,?)', existing.id, existing.localDay, JSON.stringify(existing)); });
  const first = {...value.workouts[0], id: 'first', sets: value.workouts[0].sets.map(s => ({...s, id: 'safe-set', workoutId: 'first'}))};
  const incoming = JSON.stringify({...value, workouts: [first, value.workouts[0]]});
  await assert.rejects(f.backup.restoreBackup(incoming, 'target'), /конфликтующими|конфликтующие/);
  assert.equal((await f.fitness.loadFitness()).workouts.length, 1);
  assert.equal((await f.fitness.loadFitness()).days.length, 0);
  await assert.rejects(f.backup.restoreBackup(raw, 'guest'), /Аккаунт изменился/);
  await f.db.startWorkout('Активная', ['bench']);
  await assert.rejects(f.backup.restoreBackup(raw, 'target'), /завершите текущую/);
  const exported = f.validate.parseBackup(await f.backup.exportBackup());
  assert.equal(exported.workouts.length, 1);
});
