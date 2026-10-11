import type { Workout, WorkoutSet } from '../types/fitness';

export function eligibleSets(workout: Workout, exerciseId?: string): WorkoutSet[] {
  return workout.sets.filter(s => s.kind === 'working' && (!exerciseId || s.exerciseId === exerciseId));
}
export function exerciseSessions(workouts: Workout[], exerciseId: string): Workout[] {
  return workouts.filter(w => w.status === 'completed' && eligibleSets(w, exerciseId).length > 0)
    .sort((a,b) => a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id));
}
export function bestSet(sets: WorkoutSet[]): WorkoutSet | undefined {
  return [...sets].sort((a,b) => b.loadKg - a.loadKg || b.reps - a.reps)[0];
}
export function mostReps(sets: WorkoutSet[], load: number): WorkoutSet | undefined {
  return sets.filter(s => s.loadKg === load).sort((a,b) => b.reps - a.reps)[0];
}
export function exerciseRecords(workouts: Workout[], exerciseId: string, load: number) {
  const sets = exerciseSessions(workouts, exerciseId).flatMap(w => eligibleSets(w, exerciseId));
  return { heaviest: bestSet(sets), repsAtLoad: mostReps(sets, load) };
}
export function exercisePoints(workouts: Workout[], exerciseId: string, metric: 'weight' | 'reps', load: number) {
  return exerciseSessions(workouts, exerciseId).flatMap(w => {
    const set = metric === 'weight' ? bestSet(eligibleSets(w, exerciseId)) : mostReps(eligibleSets(w, exerciseId), load);
    return set ? [{ workoutId: w.id, day: w.localDay, value: metric === 'weight' ? set.loadKg : set.reps, set }] : [];
  });
}
export interface Achievement { exerciseId: string; kind: 'weight' | 'reps' | 'first'; loadKg: number; reps: number; previous: number | null }
export function workoutAchievements(workout: Workout, history: Workout[]): Achievement[] {
  if (workout.status !== 'completed') return [];
  const earlier = history.filter(w => w.status === 'completed' && w.id !== workout.id && w.startedAt < workout.startedAt);
  return [...new Set(eligibleSets(workout).map(s => s.exerciseId))].flatMap(id => {
    const today = eligibleSets(workout, id);
    const old = earlier.flatMap(w => eligibleSets(w, id));
    const top = bestSet(today)!;
    if (!old.length) return [{ exerciseId: id, kind: 'first' as const, loadKg: top.loadKg, reps: top.reps, previous: null }];
    const achievements: Achievement[] = [];
    const oldTop = bestSet(old)!;
    if (top.loadKg > oldTop.loadKg) achievements.push({ exerciseId: id, kind: 'weight', loadKg: top.loadKg, reps: top.reps, previous: oldTop.loadKg });
    for (const load of new Set(today.map(s => s.loadKg))) {
      const before = mostReps(old, load);
      const now = mostReps(today, load)!;
      if (before && now.reps > before.reps) achievements.push({ exerciseId: id, kind: 'reps', loadKg: load, reps: now.reps, previous: before.reps });
    }
    return achievements;
  });
}
export function workoutTotals(workout: Workout) {
  const working = eligibleSets(workout);
  const elapsed = workout.endedAt ? Date.parse(workout.endedAt) - Date.parse(workout.startedAt) : NaN;
  return { working: working.length, warmups: workout.sets.length - working.length,
    exercises: new Set(workout.sets.map(s => s.exerciseId)).size,
    minutes: Number.isFinite(elapsed) && elapsed >= 0 ? Math.round(elapsed / 60000) : null,
    volume: working.reduce((total,s) => total + s.loadKg * s.reps, 0) };
}
