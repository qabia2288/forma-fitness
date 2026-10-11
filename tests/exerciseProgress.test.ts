import test from 'node:test';
import assert from 'node:assert/strict';
import { codeLoader } from './loadCode.ts';
import type { Workout, WorkoutSet } from '../src/types/fitness.ts';

const set = (id: string, kg: number, reps: number, kind: 'working' | 'warmup' = 'working'): WorkoutSet => ({ id, workoutId: 'w', exerciseId: 'bench', ordinal: 1, loadKg: kg, reps, rpe: null, kind, completedAt: '2026-10-01T10:00:00Z', pain: false, techniqueOK: true, estimated1RmKg: null });
const workout = (id: string, day: string, sets: WorkoutSet[], status: 'completed' | 'active' = 'completed'): Workout => ({ id, userId: 'guest', localDay: day, timeZone: 'UTC', startedAt: `${day}T10:00:00Z`, endedAt: `${day}T10:45:00Z`, status, restEndsAt: null, sessionRpe: null, sets });

test('exercise charts compare fixed loads and ignore warmups and unfinished sessions', async () => {
  const d = await codeLoader()<typeof import('../src/domain/exerciseProgress')>('../src/domain/exerciseProgress.ts');
  const old = workout('old', '2026-10-01', [set('a',40,8)]);
  const last = workout('last', '2026-10-03', [set('b',40,10),set('c',50,5),set('warm',100,1,'warmup')]);
  const middle = workout('middle','2026-10-02',[set('d',45,12)]);
  const active = workout('active','2026-10-04',[set('e',200,10)],'active');
  assert.deepEqual(d.exercisePoints([last, active, old, middle], 'bench', 'weight', 40).map(p => p.value), [40,45,50]);
  assert.deepEqual(d.exercisePoints([last, active, old, middle], 'bench', 'reps', 40).map(p => p.value), [8,10]);
  assert.equal(d.exerciseRecords([last, active, old], 'bench', 40).heaviest?.loadKg, 50);
  assert.equal(d.exerciseRecords([last, old], 'bench', 40).repsAtLoad?.reps, 10);
});

test('new records require prior results; more reps at a different load is not a repetition record', async () => {
  const d = await codeLoader()<typeof import('../src/domain/exerciseProgress')>('../src/domain/exerciseProgress.ts');
  const old = workout('old','2026-10-01',[set('old',40,8)]);
  const last = workout('last','2026-10-02',[set('rep',40,10),set('heavy',50,5),set('warm',100,1,'warmup')]);
  assert.deepEqual(d.workoutAchievements(last,[last,old]).map(a => a.kind), ['weight','reps']);
  assert.equal(d.workoutAchievements(old,[])[0].kind,'first');
  assert.deepEqual(d.workoutAchievements(workout('other','2026-10-03',[set('o',30,20)]),[old]),[]);
  assert.deepEqual(d.workoutAchievements(workout('same','2026-10-03',[set('o',40,8)]),[old]),[]);
  assert.deepEqual(d.workoutAchievements({ ...last, status:'active' },[old]),[]);
});

test('zero external load retains bodyweight repetition records and duration includes rest', async () => {
  const d = await codeLoader()<typeof import('../src/domain/exerciseProgress')>('../src/domain/exerciseProgress.ts');
  const old = workout('old','2026-10-01',[set('a',0,8)]);
  const last = workout('last','2026-10-02',[set('b',0,12),set('warm',0,5,'warmup')]);
  assert.deepEqual(d.exercisePoints([old,last],'bench','reps',0).map(p => p.value),[8,12]);
  assert.equal(d.workoutAchievements(last,[old])[0].kind,'reps');
  assert.deepEqual(d.workoutTotals(last),{ working:1, warmups:1, exercises:1, minutes:45, volume:0 });
  assert.equal(d.workoutTotals({ ...last, endedAt:null }).minutes,null);
});

test('all-time exercise records include workouts older than the former 200-session summary limit', async () => {
  const load = codeLoader();
  const db = await load<typeof import('../src/data/database')>('../src/data/database.ts');
  const fitness = await load<typeof import('../src/data/fitnessRepository')>('../src/data/fitnessRepository.ts');
  await db.writeTransaction(async tx => {
    for (let i=0;i<201;i++) {
      const w = workout(`w-${i}`,'2026-10-01',[set(`s-${i}`,i === 0 ? 100 : 40,8)]);
      w.startedAt = new Date(Date.UTC(2026,0,1+i,10)).toISOString();
      w.localDay = w.startedAt.slice(0,10);
      await tx.runAsync('INSERT INTO workouts VALUES(?,?,?)', w.id,w.localDay,JSON.stringify(w));
    }
  });
  const summary = await fitness.loadFitness();
  assert.equal(summary.workouts.length,201);
  const d = await load<typeof import('../src/domain/exerciseProgress')>('../src/domain/exerciseProgress.ts');
  assert.equal(d.exerciseRecords(summary.workouts,'bench',40).heaviest?.loadKg,100);
});
