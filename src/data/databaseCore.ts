import * as SQLite from "./sqliteDriver";
import { recordId } from '../domain/recordId';
import type { Workout, WorkoutSet } from "../types/fitness";
import {
  estimated1Rm,
  resourcesForDay,
  validateSet,
  weightedVolume,
} from "../domain/algorithms";
import { exercises } from "./catalog";
import { migrate } from "./migrations";
import { localDay } from "../domain/day";
import { getDataScope } from "../auth/dataScope";
import type { ExerciseTargets, ExerciseTarget } from '../types/workout';
import { validateTargets, targetFor } from '../domain/workoutTargets';

const databases = new Map<string, Promise<SQLite.SQLiteDatabase>>();
export function database(scope = getDataScope()) {
  let dbPromise = databases.get(scope);
  if (!dbPromise) {
    dbPromise = (async () => {
      const name = scope === "guest" ? "forgerealms-guest-v1.db" : `forma-account-${scope}.db`;
      const db = await SQLite.openDatabaseAsync(name);
      await migrate(db);
      return db;
    })().catch((error) => {
      databases.delete(scope);
      throw error;
    });
    databases.set(scope, dbPromise);
  }
  return dbPromise;
}
const writeTails = new Map<string, Promise<void>>();
export function writeTransaction(
  task: (tx: SQLite.SQLiteDatabase) => Promise<void>,
  scope = getDataScope(),
): Promise<void> {
  const operation = (writeTails.get(scope) ?? Promise.resolve()).then(async () => {
    await (await database(scope)).withExclusiveTransactionAsync(task);
  });
  writeTails.set(scope, operation.catch(() => {}));
  return operation;
}
export async function loadActive(): Promise<Workout | null> {
  const db = await database();
  const row = await db.getFirstAsync<{ payload: string }>(
    "SELECT payload FROM workouts WHERE json_extract(payload, '$.status')='active'",
  );
  return row ? JSON.parse(row.payload) : null;
}
export async function startWorkout(
  title = "Тренировка",
  plannedExercises: string[] = [],
  targets?: ExerciseTargets,
): Promise<Workout> {
  if (targets) validateTargets(targets, plannedExercises);
  if (
    title.length > 80 ||
    plannedExercises.some((id) => !exercises.some((e) => e.id === id))
  )
    throw new Error("Проверьте название и упражнения");
  const scope = getDataScope();
  let result!: Workout;
  await writeTransaction(async (tx) => {
    const active = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM workouts WHERE json_extract(payload, '$.status')='active'",
    );
    if (active) {
      result = JSON.parse(active.payload);
      return;
    }
    const now = new Date();
    result = {
      id: recordId(),
      userId: scope === "guest" ? "local-guest" : scope,
      localDay: localDay(now),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      title,
      plannedExercises,
      targets,
      startedAt: now.toISOString(),
      endedAt: null,
      status: "active",
      restEndsAt: null,
      sessionRpe: null,
      sets: [],
    };
    await tx.runAsync(
      "INSERT INTO workouts VALUES(?,?,?)",
      result.id,
      result.localDay,
      JSON.stringify(result),
    );
  });
  return result;
}
export async function matterBalance(): Promise<number> {
  const row = await (
    await database()
  ).getFirstAsync<{ total: number }>(
    "SELECT coalesce(sum(matter),0) AS total FROM reward_events",
  );
  return row?.total ?? 0;
}
export type SetInput = Pick<
  WorkoutSet,
  | "id"
  | "exerciseId"
  | "loadKg"
  | "reps"
  | "rpe"
  | "kind"
  | "techniqueOK"
  | "pain"
>;

async function bodyweightForVolume(tx: SQLite.SQLiteDatabase): Promise<number> {
  const row = await tx.getFirstAsync<{ kg: number }>(
    "SELECT kg FROM weight_entries ORDER BY local_day DESC LIMIT 1",
  );
  // Bodyweight is only used for an internal volume estimate. Keep logging
  // usable before the user adds a weight entry, without presenting a made-up
  // number in the interface.
  return row?.kg ?? 70;
}

export async function saveSet(
  workoutId: string,
  input: SetInput,
): Promise<{ workout: Workout; award: number; balance: number }> {
  validateSet(input);
  const ex = exercises.find((e) => e.id === input.exerciseId);
  if (!ex) throw new Error("Неизвестное упражнение");
  let result!: { workout: Workout; award: number; balance: number };
  await writeTransaction(async (tx) => {
    const row = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM workouts WHERE id=?",
      workoutId,
    );
    if (!row) throw new Error("Тренировка не найдена");
    const workout: Workout = JSON.parse(row.payload);
    const balanceRow = await tx.getFirstAsync<{ total: number }>(
      "SELECT coalesce(sum(matter),0) AS total FROM reward_events",
    );
    const balance = balanceRow?.total ?? 0;
    const prior = workout.sets.find((s) => s.id === input.id);
    if (prior) {
      if (
        prior.loadKg !== input.loadKg ||
        prior.reps !== input.reps ||
        prior.rpe !== input.rpe ||
        prior.exerciseId !== input.exerciseId ||
        prior.kind !== input.kind ||
        prior.pain !== input.pain ||
        prior.techniqueOK !== input.techniqueOK
      )
        throw new Error("Повторный ID с другими данными");
      result = { workout, award: 0, balance };
      return;
    }
    if (workout.status !== "active") throw new Error("Тренировка завершена");
    const set: WorkoutSet = {
      ...input,
      workoutId,
      ordinal: workout.sets.length + 1,
      completedAt: new Date().toISOString(),
      estimated1RmKg:
        input.kind === "working" && input.techniqueOK && !input.pain
          ? estimated1Rm(input.loadKg, input.reps, input.rpe)
          : null,
    };
    workout.sets.push(set);
    const pref = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM settings WHERE key='fitness-preferences'",
    );
    workout.restEndsAt =
      Date.now() + (pref ? JSON.parse(pref.payload).restSeconds : 90) * 1000;
    const rows = await tx.getAllAsync<{ id: string; payload: string }>(
      "SELECT id,payload FROM workouts WHERE local_day=?",
      workout.localDay,
    );
    const bodyweightKg = await bodyweightForVolume(tx);
    const volume = rows.reduce((total, r) => {
      const w: Workout = r.id === workoutId ? workout : JSON.parse(r.payload);
      return (
        total +
        exercises.reduce(
          (v, e) =>
            v +
            weightedVolume(
              w.sets.filter((s) => s.exerciseId === e.id),
              e,
              bodyweightKg,
            ),
          0,
        )
      );
    }, 0);
    const awarded = await tx.getFirstAsync<{ total: number }>(
      "SELECT coalesce(sum(matter),0) AS total FROM reward_events WHERE local_day=?",
      workout.localDay,
    );
    const award = Math.max(
      0,
      resourcesForDay(volume, 0).matter - (awarded?.total ?? 0),
    );
    await tx.runAsync(
      "UPDATE workouts SET payload=? WHERE id=?",
      JSON.stringify(workout),
      workoutId,
    );
    await tx.runAsync(
      "INSERT INTO reward_events VALUES(?,?,?,?)",
      recordId(),
      set.id,
      workout.localDay,
      award,
    );
    await tx.runAsync(
      "INSERT INTO outbox VALUES(?,?,?,?)",
      set.id,
      workoutId,
      JSON.stringify({
        type: "save-set",
        set,
        workoutId,
        localDay: workout.localDay,
        rulesVersion: "economy-v1",
      }),
      set.completedAt,
    );
    result = { workout, award, balance: balance + award };
  });
  return result;
}
export async function finishWorkout(
  id: string,
  sessionRpe: number | null,
): Promise<Workout> {
  if (
    sessionRpe !== null &&
    (!Number.isFinite(sessionRpe) || sessionRpe < 1 || sessionRpe > 10)
  )
    throw new Error("Оценка усилия: от 1 до 10");
  let result!: Workout;
  await writeTransaction(async (tx) => {
    const row = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM workouts WHERE id=?",
      id,
    );
    if (!row) throw new Error("Тренировка не найдена");
    const workout: Workout = JSON.parse(row.payload);
    result = workout;
    if (workout.status === "completed") return;
    if (!workout.sets.length) throw new Error("Сначала сохраните подход");
    workout.status = "completed";
    workout.endedAt = new Date().toISOString();
    workout.restEndsAt = null;
    workout.sessionRpe = sessionRpe;
    await tx.runAsync(
      "UPDATE workouts SET payload=? WHERE id=?",
      JSON.stringify(workout),
      id,
    );
    await tx.runAsync(
      "INSERT INTO outbox VALUES(?,?,?,?)",
      `finish:${id}`,
      id,
      JSON.stringify({ type: "finish-workout", workout }),
      workout.endedAt,
    );
  });
  return result;
}

async function rewriteDayMatter(
  tx: SQLite.SQLiteDatabase,
  day: string,
): Promise<void> {
  const rows = await tx.getAllAsync<{ payload: string }>(
    "SELECT payload FROM workouts WHERE local_day=?",
    day,
  );
  const bodyweightKg = await bodyweightForVolume(tx);
  const volume = rows.reduce((sum, row) => {
    const w: Workout = JSON.parse(row.payload);
    return (
      sum +
      exercises.reduce(
        (s, e) =>
          s +
          weightedVolume(
            w.sets.filter((x) => x.exerciseId === e.id),
            e,
            bodyweightKg,
          ),
        0,
      )
    );
  }, 0);
  await tx.runAsync("UPDATE reward_events SET matter=0 WHERE local_day=?", day);
  await tx.runAsync(
    "INSERT INTO reward_events VALUES(?,?,?,?) ON CONFLICT(source_id) DO UPDATE SET matter=excluded.matter",
    recordId(),
    `recalculated:${day}`,
    day,
    resourcesForDay(volume, 0).matter,
  );
}
export async function changeSet(
  workoutId: string,
  id: string,
  input: SetInput | null,
): Promise<Workout> {
  if (input) validateSet(input);
  let result!: Workout;
  await writeTransaction(async (tx) => {
    const row = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM workouts WHERE id=?",
      workoutId,
    );
    if (!row) throw new Error("Тренировка не найдена");
    const w: Workout = JSON.parse(row.payload);
    if (w.status === "completed" && !input && w.sets.length === 1)
      throw new Error("В завершённой тренировке должен остаться хотя бы один подход");
    const index = w.sets.findIndex((s) => s.id === id);
    if (index < 0) throw new Error("Подход не найден");
    if (input) {
      if (input.id !== id || input.exerciseId !== w.sets[index].exerciseId)
        throw new Error("Нельзя заменить упражнение в записанном подходе");
      w.sets[index] = {
        ...w.sets[index],
        ...input,
        estimated1RmKg:
          input.kind === "working" && input.techniqueOK && !input.pain
            ? estimated1Rm(input.loadKg, input.reps, input.rpe)
            : null,
      };
    } else w.sets.splice(index, 1);
    w.sets = w.sets.map((s, i) => ({ ...s, ordinal: i + 1 }));
    await tx.runAsync(
      "UPDATE workouts SET payload=? WHERE id=?",
      JSON.stringify(w),
      w.id,
    );
    await tx.runAsync(
      "INSERT INTO outbox VALUES(?,?,?,?)",
      recordId(),
      w.id,
      JSON.stringify({
        type: input ? "edit-set" : "delete-set",
        setId: id,
        set: input,
      }),
      new Date().toISOString(),
    );
    await rewriteDayMatter(tx, w.localDay);
    result = w;
  });
  return result;
}
export async function setRest(
  workoutId: string,
  seconds: number,
): Promise<Workout> {
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > 600)
    throw new Error("Отдых: 0–600 секунд");
  let result!: Workout;
  await writeTransaction(async (tx) => {
    const row = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM workouts WHERE id=?",
      workoutId,
    );
    if (!row) throw new Error("Тренировка не найдена");
    result = JSON.parse(row.payload);
    if (result.status !== "active") throw new Error("Тренировка завершена");
    result.restEndsAt = seconds ? Date.now() + seconds * 1000 : null;
    await tx.runAsync(
      "UPDATE workouts SET payload=? WHERE id=?",
      JSON.stringify(result),
      workoutId,
    );
  });
  return result;
}
export async function selectExercise(
  workoutId: string,
  exerciseId: string,
): Promise<Workout> {
  if (!exercises.some((e) => e.id === exerciseId))
    throw new Error("Неизвестное упражнение");
  let result!: Workout;
  await writeTransaction(async (tx) => {
    const row = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM workouts WHERE id=?",
      workoutId,
    );
    if (!row) throw new Error("Тренировка не найдена");
    result = JSON.parse(row.payload);
    if (result.status !== "active") throw new Error("Тренировка завершена");
    result.plannedExercises = [
      ...new Set([...(result.plannedExercises ?? []), exerciseId]),
    ];
    await tx.runAsync(
      "UPDATE workouts SET payload=? WHERE id=?",
      JSON.stringify(result),
      workoutId,
    );
  });
  return result;
}
export async function updateWorkoutTarget(workoutId: string, exerciseId: string, target: ExerciseTarget): Promise<Workout> {
  validateTargets({ [exerciseId]: target }, [exerciseId]);
  return updateWorkoutPlan(workoutId, w => {
    if (!w.plannedExercises?.includes(exerciseId)) throw new Error('Упражнение не найдено в тренировке');
    w.targets = { ...w.targets, [exerciseId]: target };
  });
}
export async function replaceWorkoutExercise(workoutId: string, from: string, to: string): Promise<Workout> {
  if (from === to || !exercises.some(e => e.id === to)) throw new Error('Выберите другое упражнение');
  return updateWorkoutPlan(workoutId, w => {
    if (!w.plannedExercises?.includes(from) || w.plannedExercises.includes(to)) throw new Error('Это упражнение уже есть в плане или исходное упражнение не найдено');
    const target = targetFor(w.targets, from);
    w.plannedExercises = w.plannedExercises.map(id => id === from ? to : id);
    w.targets = { ...w.targets, [to]: { ...target, weightMode: 'total' } };
    delete w.targets[from];
    // Recorded sets retain their original exercise and load, including after replacement.
  });
}
async function updateWorkoutPlan(id: string, change: (workout: Workout) => void): Promise<Workout> {
  let result!: Workout;
  await writeTransaction(async tx => {
    const row = await tx.getFirstAsync<{ payload: string }>('SELECT payload FROM workouts WHERE id=?', id);
    if (!row) throw new Error('Тренировка не найдена');
    result = JSON.parse(row.payload);
    if (result.status !== 'active') throw new Error('Тренировка завершена');
    change(result);
    await tx.runAsync('UPDATE workouts SET payload=? WHERE id=?', JSON.stringify(result), id);
  });
  return result;
}
export async function cancelEmptyWorkout(workoutId: string): Promise<void> {
  await writeTransaction(async (tx) => {
    const row = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM workouts WHERE id=?",
      workoutId,
    );
    if (!row) return;
    const w: Workout = JSON.parse(row.payload);
    if (w.status !== "active" || w.sets.length)
      throw new Error("Можно отменить только пустую тренировку");
    await tx.runAsync("DELETE FROM workouts WHERE id=?", workoutId);
  });
}
