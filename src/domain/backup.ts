import { parseDay } from './day';
import { exercises } from '../data/catalog';
import { validateTargets } from './workoutTargets';
import type { Workout } from '../types/fitness';
import type { DiaryDay, WeightEntry } from '../types/diary';
import type { RoutinePlan } from '../types/workout';

export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;
export interface Backup {
  format: 'forma-journal'; version: 1; createdAt: string;
  workouts: Workout[]; days: DiaryDay[]; weights: WeightEntry[]; plans: RoutinePlan[];
}
type Check = (value: unknown) => unknown;
const fail = (): never => { throw new Error('Файл повреждён или содержит неподдерживаемые данные.'); };
const text = (max: number, min = 0): Check => v => typeof v === 'string' && v.length >= min && v.length <= max ? v : fail();
const number = (min: number, max: number, integer = false): Check => v => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max && (!integer || Number.isInteger(v)) ? v : fail();
const bool: Check = v => typeof v === 'boolean' ? v : fail();
const choice = (...values: unknown[]): Check => v => values.includes(v) ? v : fail();
const nullable = (check: Check): Check => v => v === null ? null : check(v);
const optional = (check: Check): Check => v => v === undefined ? undefined : check(v);
const array = (check: Check, max = 10000): Check => v => Array.isArray(v) && v.length <= max ? v.map(check) : fail();
const object = (fields: Record<string, Check>): Check => v => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return fail();
  const source = v as Record<string, unknown>;
  return Object.fromEntries(Object.entries(fields).map(([key, check]) => [key, check(source[key])]));
};
const id = text(128, 1);
const date: Check = v => { if (typeof v !== 'string') return fail(); parseDay(v); return v; };
const timestamp: Check = v => typeof v === 'string' && v.length <= 40 && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v)) ? v : fail();
const timezone: Check = v => { text(100, 1)(v); try { new Intl.DateTimeFormat('en', { timeZone: v as string }); } catch { fail(); } return v; };
const exercise: Check = v => exercises.some(e => e.id === v) ? v : fail();
const metric = (max: number) => object({ value: nullable(number(0, max)), source: choice(null, 'manual', 'healthkit', 'healthconnect'), status: choice('available', 'unavailable', 'denied', 'empty-or-denied', 'needs-source', 'error', 'empty', 'manual'), recordedAt: nullable(timestamp), attemptedAt: nullable(timestamp), sources: array(text(200), 100) });
const targets: Check = v => {
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length > 100) return fail();
  return Object.fromEntries(Object.entries(v).map(([key, value]) => [exercise(key), object({ sets: number(1, 20, true), minReps: number(1, 100, true), maxReps: number(1, 100, true), weightMode: choice('total', 'per-dumbbell') })(value)]));
};
const set = object({ id, workoutId: id, exerciseId: exercise, ordinal: number(1, 10000, true), loadKg: number(0, 1000), reps: number(1, 100, true), rpe: nullable(number(1, 10)), kind: choice('working', 'warmup'), completedAt: timestamp, techniqueOK: bool, pain: bool, estimated1RmKg: nullable(number(0, 10000)) });
const workout = object({ id, userId: () => 'backup', localDay: date, timeZone: timezone, startedAt: timestamp, endedAt: timestamp, status: choice('completed'), restEndsAt: () => null, sessionRpe: nullable(number(1, 10)), title: optional(text(80)), plannedExercises: optional(array(exercise, 100)), targets: optional(targets), sets: array(set, 10000) });
const day = object({ localDay: date, timeZone: timezone, steps: metric(1000000), sleepMinutes: metric(1440), activeKcal: metric(1000000), water: array(object({ id, ml: number(1, 3000), createdAt: timestamp })), meals: array(object({ id, name: text(80, 1), kcal: number(0, 10000), proteinG: nullable(number(0, 2000)), fatG: nullable(number(0, 2000)), carbsG: nullable(number(0, 2000)), createdAt: timestamp, slot: optional(choice('breakfast', 'lunch', 'dinner', 'snack')) })), checkIn: nullable(object({ energy: number(1, 10), soreness: number(0, 10), pain: bool, createdAt: timestamp })) });
const weight = object({ localDay: date, kg: number(20, 500), recordedAt: timestamp });
const plan = object({ id, title: text(80, 1), exerciseIds: array(exercise, 20), targets: optional(targets), createdAt: timestamp, updatedAt: timestamp });
function unique(values: string[]) { if (new Set(values).size !== values.length) fail(); }

/** Reconstruct only known fields: imported extras never become app data or credentials. */
export function parseBackup(raw: string): Backup {
  let byteLength = 0;
  for (const char of raw) { const point = char.codePointAt(0)!; byteLength += point < 128 ? 1 : point < 2048 ? 2 : point < 65536 ? 3 : 4; }
  if (byteLength > MAX_BACKUP_BYTES) throw new Error('Размер копии должен быть не больше 8 МБ.');
  let input: unknown;
  try { input = JSON.parse(raw); } catch { throw new Error('Не удалось прочитать JSON-файл.'); }
  const value = object({ format: choice('forma-journal'), version: choice(1), createdAt: timestamp, workouts: array(workout), days: array(day), weights: array(weight), plans: array(plan, 1000) })(input) as Backup;
  unique(value.workouts.map(w => w.id)); unique(value.days.map(d => d.localDay)); unique(value.weights.map(w => w.localDay)); unique(value.plans.map(p => p.id));
  unique(value.workouts.flatMap(w => w.sets.map(s => s.id)));
  for (const w of value.workouts) {
    if (!w.sets.length || Date.parse(w.endedAt!) < Date.parse(w.startedAt) || w.sets.some(s => s.workoutId !== w.id)) fail();
    if (w.plannedExercises) unique(w.plannedExercises);
    if (w.targets) validateTargets(w.targets, w.plannedExercises ?? []);
  }
  for (const d of value.days) {
    unique(d.water.map(w => w.id)); unique(d.meals.map(m => m.id));
    if (d.water.reduce((sum, w) => sum + w.ml, 0) > 20000 || d.meals.some(m => !m.name.trim())) fail();
  }
  for (const p of value.plans) {
    if (!p.title.trim() || !p.exerciseIds.length) fail();
    unique(p.exerciseIds); if (p.targets) validateTargets(p.targets, p.exerciseIds);
  }
  return value;
}
