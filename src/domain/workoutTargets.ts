import type { ExerciseTarget, ExerciseTargets } from '../types/workout';
import type { Workout } from '../types/fitness';
import { exercises } from '../data/catalog';

export const defaultTarget: ExerciseTarget = { sets: 3, minReps: 8, maxReps: 12, weightMode: 'total' };
export function targetFor(targets: ExerciseTargets | undefined, id: string): ExerciseTarget {
  return targets?.[id] ?? defaultTarget;
}
export function validateTargets(targets: ExerciseTargets, ids: string[]): void {
  if (!targets || typeof targets !== 'object' || Array.isArray(targets)) throw new Error('Проверьте цели упражнений');
  for (const [id, t] of Object.entries(targets)) {
    if (!ids.includes(id) || !t || !Number.isInteger(t.sets) || t.sets < 1 || t.sets > 20 ||
      !Number.isInteger(t.minReps) || !Number.isInteger(t.maxReps) || t.minReps < 1 || t.maxReps > 100 || t.minReps > t.maxReps ||
      !['total', 'per-dumbbell'].includes(t.weightMode) ||
      (t.weightMode === 'per-dumbbell' && exercises.find(e => e.id === id)?.equipment !== 'dumbbell')) throw new Error('Подходы: 1–20. Повторы: 1–100, от меньшего к большему. Вес за одну гантель доступен только для гантелей.');
  }
}
export function workingSets(workout: Workout, id: string) {
  return workout.sets.filter(s => s.exerciseId === id && s.kind === 'working');
}
export function previousSets(workouts: Workout[], id: string) {
  const previous = workouts.filter(w => w.status === 'completed' && workingSets(w, id).length)
    .sort((a,b) => b.startedAt.localeCompare(a.startedAt))[0];
  return previous ? workingSets(previous, id) : [];
}
export function nextExercise(workout: Workout, id: string): string | undefined {
  const ids = workout.plannedExercises ?? [];
  const after = ids.slice(ids.indexOf(id) + 1);
  const before = ids.slice(0, Math.max(0, ids.indexOf(id)));
  return [...after, ...before].find(candidate => workingSets(workout, candidate).length < targetFor(workout.targets, candidate).sets);
}
export function displayedLoad(total: number, mode: ExerciseTarget['weightMode']): number {
  return mode === 'per-dumbbell' ? total / 2 : total;
}
export function storedLoad(value: number, mode: ExerciseTarget['weightMode']): number {
  return mode === 'per-dumbbell' ? value * 2 : value;
}
