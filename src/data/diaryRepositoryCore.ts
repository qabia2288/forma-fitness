import type { SQLiteDatabase } from "expo-sqlite";
import { writeTransaction } from "./database";
import {
  emptyDay,
  emptyMetric,
  mergeHealth,
  waterTotal,
} from "../domain/diary";
import { finiteRange, resourcesForDay } from "../domain/algorithms";
import { parseDay } from "../domain/day";
import type { HealthSnapshot } from "../health/types";
import type {
  DiaryDay,
  Goals,
  Meal,
  RealmSnapshot,
  CheckIn,
  WaterEntry,
} from "../types/diary";
import type { Workout } from "../types/fitness";

async function readDay(db: SQLiteDatabase, day: string): Promise<DiaryDay> {
  parseDay(day);
  const row = await db.getFirstAsync<{ payload: string }>(
    "SELECT payload FROM diary_days WHERE local_day=?",
    day,
  );
  return row
    ? JSON.parse(row.payload)
    : emptyDay(day, Intl.DateTimeFormat().resolvedOptions().timeZone);
}
async function writeDay(tx: SQLiteDatabase, day: DiaryDay): Promise<void> {
  await tx.runAsync(
    "INSERT INTO diary_days(local_day,payload) VALUES(?,?) ON CONFLICT(local_day) DO UPDATE SET payload=excluded.payload",
    day.localDay,
    JSON.stringify(day),
  );
}
async function updateDay(
  day: string,
  change: (current: DiaryDay, tx: SQLiteDatabase) => Promise<DiaryDay>,
): Promise<void> {
  await writeTransaction(async (tx) => {
    await writeDay(tx, await change(await readDay(tx, day), tx));
  });
}
export async function loadRealm(day: string): Promise<RealmSnapshot> {
  // Read after pending writes; a single transaction produces a coherent UI snapshot.
  let result!: RealmSnapshot;
  await writeTransaction(async (tx) => {
    const daily = await readDay(tx, day);
    const goals = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM settings WHERE key='goals'",
    );
    const source = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM settings WHERE key='sleep-source'",
    );
    const matter = await tx.getFirstAsync<{ total: number }>(
      "SELECT coalesce(sum(matter),0) AS total FROM reward_events",
    );
    const energy = await tx.getFirstAsync<{ total: number }>(
      "SELECT coalesce(sum(amount),0) AS total FROM daily_energy",
    );
    const dayEnergy = await tx.getFirstAsync<{ amount: number }>(
      "SELECT amount FROM daily_energy WHERE local_day=?",
      day,
    );
    const workouts = await tx.getAllAsync<{ payload: string }>(
      "SELECT payload FROM workouts WHERE local_day=? ORDER BY json_extract(payload,'$.startedAt') DESC",
      day,
    );
    const total = await tx.getFirstAsync<{ count: number }>(
      "SELECT count(*) AS count FROM workouts WHERE json_extract(payload,'$.status')='completed'",
    );
    result = {
      day: daily,
      goals: goals ? JSON.parse(goals.payload) : { steps: null, waterMl: null },
      matter: matter?.total ?? 0,
      energy: energy?.total ?? 0,
      dayEnergy: dayEnergy?.amount ?? 0,
      workouts: workouts.map((w) => JSON.parse(w.payload)),
      totalCompletedWorkouts: total?.count ?? 0,
      sleepSource: source ? JSON.parse(source.payload) : null,
    };
  });
  return result;
}
async function updateEnergy(tx: SQLiteDatabase, day: string, steps: number) {
  const amount = resourcesForDay(0, steps).energy;
  // Replace the allocation. Corrections downward reverse the previous provisional reward.
  await tx.runAsync(
    "INSERT INTO daily_energy(local_day,amount) VALUES(?,?) ON CONFLICT(local_day) DO UPDATE SET amount=excluded.amount",
    day,
    amount,
  );
}
export async function applyHealth(
  day: string,
  snapshot: HealthSnapshot,
): Promise<void> {
  await updateDay(day, async (current, tx) => {
    const merged = mergeHealth(current, snapshot);
    if (
      snapshot.steps.status === "available" &&
      merged.steps.attemptedAt === snapshot.capturedAt
    )
      await updateEnergy(tx, day, merged.steps.value!);
    return merged;
  });
}
export async function saveManualActivity(
  day: string,
  values: { steps?: number; sleepMinutes?: number },
): Promise<void> {
  if (values.steps !== undefined) {
    finiteRange(values.steps, 0, 1e6, "Шаги");
    if (!Number.isInteger(values.steps))
      throw new Error("Шаги должны быть целыми");
  }
  if (values.sleepMinutes !== undefined)
    finiteRange(values.sleepMinutes, 0, 1440, "Сон");
  if (values.steps === undefined && values.sleepMinutes === undefined)
    throw new Error("Введите шаги или сон");
  await updateDay(day, async (current, tx) => {
    const now = new Date().toISOString();
    const changed = { ...current };
    for (const key of ["steps", "sleepMinutes"] as const)
      if (values[key] !== undefined)
        changed[key] = {
          value: values[key]!,
          status: "manual",
          source: "manual",
          recordedAt: now,
          attemptedAt: now,
          sources: [],
        };
    if (values.steps !== undefined) await updateEnergy(tx, day, values.steps);
    return changed;
  });
}
export async function addWater(day: string, entry: WaterEntry): Promise<void> {
  finiteRange(entry.ml, 1, 3000, "Порция воды");
  await updateDay(day, async (current) => {
    const existing = current.water.find((w) => w.id === entry.id);
    if (existing) {
      if (existing.ml !== entry.ml)
        throw new Error("Повторный ID воды с другими данными");
      return current;
    }
    if (waterTotal(current) + entry.ml > 20000)
      throw new Error("Проверьте количество воды за день");
    return { ...current, water: [...current.water, entry] };
  });
}
export async function addMeal(day: string, entry: Meal): Promise<void> {
  if (!entry.name.trim() || entry.name.length > 80)
    throw new Error("Название еды: от 1 до 80 символов");
  finiteRange(entry.kcal, 0, 10000, "Калории");
  for (const key of ["proteinG", "fatG", "carbsG"] as const)
    if (entry[key] !== null) finiteRange(entry[key], 0, 2000, key);
  await updateDay(day, async (current) => {
    const existing = current.meals.find((m) => m.id === entry.id);
    if (existing) {
      if (JSON.stringify(existing) !== JSON.stringify(entry))
        throw new Error("Повторный ID еды с другими данными");
      return current;
    }
    return { ...current, meals: [...current.meals, entry] };
  });
}
export async function editMeal(day: string, entry: Meal): Promise<void> {
  if (!entry.name.trim() || entry.name.length > 80)
    throw new Error("Название еды: от 1 до 80 символов");
  finiteRange(entry.kcal, 0, 10000, "Калории");
  for (const key of ["proteinG", "fatG", "carbsG"] as const)
    if (entry[key] !== null) finiteRange(entry[key], 0, 2000, key);
  await updateDay(day, async (current) => {
    const existing = current.meals.find((m) => m.id === entry.id);
    if (!existing) throw new Error("Запись уже удалена. Обновите экран.");
    return {
      ...current,
      meals: current.meals.map((m) =>
        m.id === entry.id ? { ...entry, createdAt: existing.createdAt } : m,
      ),
    };
  });
}
export async function deleteEntry(
  day: string,
  kind: "water" | "meals",
  id: string,
): Promise<void> {
  await updateDay(day, async (current) => ({
    ...current,
    [kind]: current[kind].filter((entry) => entry.id !== id),
  }));
}
export async function saveCheckIn(
  day: string,
  checkIn: CheckIn,
): Promise<void> {
  finiteRange(checkIn.energy, 1, 10, "Самочувствие");
  finiteRange(checkIn.soreness, 0, 10, "Болезненность мышц");
  await updateDay(day, async (current) => ({ ...current, checkIn }));
}
export async function saveGoals(goals: Goals): Promise<void> {
  if (goals.steps !== null) finiteRange(goals.steps, 1, 1e6, "Цель шагов");
  if (goals.waterMl !== null) finiteRange(goals.waterMl, 1, 20000, "Цель воды");
  await writeTransaction(async (tx) => {
    await tx.runAsync(
      "INSERT INTO settings VALUES('goals',?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload",
      JSON.stringify(goals),
    );
  });
}
export async function saveSleepSource(source: string | null): Promise<void> {
  await writeTransaction(async (tx) => {
    await tx.runAsync(
      "INSERT INTO settings VALUES('sleep-source',?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload",
      JSON.stringify(source),
    );
  });
}
export async function clearActivity(day: string): Promise<void> {
  await updateDay(day, async (current, tx) => {
    await tx.runAsync("DELETE FROM daily_energy WHERE local_day=?", day);
    return {
      ...current,
      steps: emptyMetric(),
      sleepMinutes: emptyMetric(),
      activeKcal: emptyMetric(),
    };
  });
}
