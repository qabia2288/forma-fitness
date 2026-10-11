import { writeTransaction } from "./database";
import { finiteRange } from "../domain/algorithms";
import { parseDay } from "../domain/day";
import type {
  DiaryDay,
  FitnessPreferences,
  FitnessSummary,
  Meal,
} from "../types/diary";
import type { Workout } from "../types/fitness";
export const defaultPreferences: FitnessPreferences = {
  name: "",
  focus: "habit",
  restSeconds: 90,
  onboarded: false,
};
export async function loadFitness(): Promise<FitnessSummary> {
  let result!: FitnessSummary;
  await writeTransaction(async (tx) => {
    const prefs = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM settings WHERE key='fitness-preferences'",
    );
    const workouts = await tx.getAllAsync<{ payload: string }>(
      "SELECT payload FROM workouts ORDER BY json_extract(payload,'$.startedAt') DESC",
    );
    const rows = await tx.getAllAsync<{ payload: string }>(
      "SELECT payload FROM diary_days ORDER BY local_day DESC LIMIT 90",
    );
    const weights = await tx.getAllAsync<{
      local_day: string;
      kg: number;
      recorded_at: string;
    }>("SELECT * FROM weight_entries ORDER BY local_day DESC LIMIT 180");
    const days: DiaryDay[] = rows.map((r) => JSON.parse(r.payload));
    const unique = new Map<string, Meal>();
    for (const d of days)
      for (const m of [...d.meals].reverse()) {
        const key = m.name.toLocaleLowerCase();
        if (!unique.has(key)) unique.set(key, m);
      }
    result = {
      preferences: prefs
        ? { ...defaultPreferences, ...JSON.parse(prefs.payload) }
        : defaultPreferences,
      weights: weights.map((w) => ({
        localDay: w.local_day,
        kg: w.kg,
        recordedAt: w.recorded_at,
      })),
      workouts: workouts.map((r) => JSON.parse(r.payload) as Workout),
      recentMeals: [...unique.values()].slice(0, 12),
      days,
    };
  });
  return result;
}
export async function savePreferences(
  value: FitnessPreferences,
): Promise<void> {
  if (
    value.name.length > 40 ||
    !["habit", "strength", "wellbeing"].includes(value.focus)
  )
    throw new Error("Проверьте настройки профиля");
  finiteRange(value.restSeconds, 30, 600, "Время отдыха");
  await writeTransaction(async (tx) => {
    await tx.runAsync(
      "INSERT INTO settings VALUES('fitness-preferences',?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload",
      JSON.stringify(value),
    );
  });
}
export async function saveWeight(day: string, kg: number): Promise<void> {
  parseDay(day);
  finiteRange(kg, 20, 500, "Вес");
  await writeTransaction(async (tx) => {
    await tx.runAsync(
      "INSERT INTO weight_entries VALUES(?,?,?) ON CONFLICT(local_day) DO UPDATE SET kg=excluded.kg, recorded_at=excluded.recorded_at",
      day,
      kg,
      new Date().toISOString(),
    );
  });
}
export async function deleteWeight(day: string): Promise<void> {
  parseDay(day);
  await writeTransaction(async (tx) => {
    await tx.runAsync("DELETE FROM weight_entries WHERE local_day=?", day);
  });
}
