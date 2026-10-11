import test from 'node:test';
import assert from 'node:assert/strict';
import { codeLoader } from './loadCode.ts';

test('targets persist through reload; replacement preserves recorded sets and saved routine', async () => {
  const load = codeLoader();
  const db = await load<typeof import('../src/data/database')>('../src/data/database.ts');
  const plans = await load<typeof import('../src/data/workoutPlansRepository')>('../src/data/workoutPlansRepository.ts');
  const target = { sets: 2, minReps: 6, maxReps: 10, weightMode: 'total' as const };
  const plan = { id: 'routine', title: 'Верх', exerciseIds: ['bench', 'row'], targets: { bench: target }, createdAt: '2026-10-09', updatedAt: '2026-10-09' };
  await plans.saveWorkoutPlan(plan);
  const routine = (await plans.loadWorkoutPlans())[0];
  const w = await db.startWorkout(routine.title, routine.exerciseIds, routine.targets);
  assert.deepEqual((await db.loadActive())?.targets?.bench, target);
  await db.saveSet(w.id, { id: 'recorded', exerciseId: 'bench', loadKg: 40, reps: 8, rpe: null, kind: 'working', techniqueOK: true, pain: false });
  await assert.rejects(db.updateWorkoutTarget(w.id, 'bench', { ...target, minReps: 12 }));
  assert.deepEqual((await db.loadActive())?.targets?.bench, target);
  await assert.rejects(db.replaceWorkoutExercise(w.id, 'bench', 'row'));
  const replaced = await db.replaceWorkoutExercise(w.id, 'bench', 'db-bench');
  assert.deepEqual(replaced.plannedExercises, ['db-bench', 'row']);
  assert.equal(replaced.sets[0].exerciseId, 'bench');
  assert.equal(replaced.sets[0].loadKg, 40);
  assert.deepEqual(replaced.targets?.['db-bench'], target);
  assert.equal(replaced.targets?.bench, undefined);
  await db.updateWorkoutTarget(w.id, 'db-bench', { ...target, weightMode: 'per-dumbbell' });
  assert.equal((await db.loadActive())?.targets?.['db-bench'].weightMode, 'per-dumbbell');
  assert.deepEqual((await plans.loadWorkoutPlans())[0], plan);
  await db.finishWorkout(w.id, null);
  await assert.rejects(db.replaceWorkoutExercise(w.id, 'db-bench', 'incline'));
});

test('legacy routines remain valid and invalid target plans do not overwrite them', async () => {
  const plans = await codeLoader()<typeof import('../src/data/workoutPlansRepository')>('../src/data/workoutPlansRepository.ts');
  const plan = { id: 'legacy', title: 'Старый', exerciseIds: ['bench'], createdAt: '2026-10-09', updatedAt: '2026-10-09' };
  await plans.saveWorkoutPlan(plan);
  await assert.rejects(plans.saveWorkoutPlan({ ...plan, targets: { bench: { sets: 0, minReps: 8, maxReps: 12, weightMode: 'total' } } }));
  await assert.rejects(plans.saveWorkoutPlan({ ...plan, targets: { bench: { sets: 3, minReps: 8, maxReps: 12, weightMode: 'per-dumbbell' } } }));
  assert.deepEqual((await plans.loadWorkoutPlans())[0], plan);
});

test('comparison uses one most recent workout and warmups do not complete planned sets', async () => {
  const d = await codeLoader()<typeof import('../src/domain/workoutTargets')>('../src/domain/workoutTargets.ts');
  const base = { id: 'w', userId: 'guest', localDay: '2026-10-09', timeZone: 'UTC', endedAt: null, restEndsAt: null, sessionRpe: null };
  const set = { id: 's', workoutId: 'w', exerciseId: 'bench', ordinal: 1, loadKg: 40, reps: 10, rpe: null, kind: 'working' as const, completedAt: '2026-10-09', techniqueOK: true, pain: false, estimated1RmKg: null };
  const w = { ...base, startedAt: '2026-10-09', status: 'active' as const, plannedExercises: ['bench', 'row'], sets: [{ ...set, kind: 'warmup' as const }, set] };
  assert.equal(d.workingSets(w, 'bench').length, 1);
  assert.equal(d.nextExercise(w, 'bench'), 'row');
  const old = { ...w, status: 'completed' as const, startedAt: '2026-10-01', sets: [{ ...set, loadKg: 20 }] };
  const latest = { ...old, startedAt: '2026-10-08', sets: [set, { ...set, id: 's2', reps: 8 }] };
  assert.deepEqual(d.previousSets([old, w, latest], 'bench').map(s => s.reps), [10, 8]);
  assert.equal(d.storedLoad(20, 'per-dumbbell'), 40);
  assert.equal(d.displayedLoad(40, 'per-dumbbell'), 20);
});
