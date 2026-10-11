import { writeTransaction } from "./database";
import { exercises } from "./catalog";
import type { RoutinePlan } from "../types/workout";
import { validateTargets } from '../domain/workoutTargets';

const PLANS_KEY = "workout-plans-v1";

function parsePlans(payload: string | undefined): RoutinePlan[] {
  if (!payload) return [];
  try {
    const value = JSON.parse(payload);
    if (!Array.isArray(value)) return [];
    return value.filter(
      (plan): plan is RoutinePlan =>
        !!plan &&
        typeof plan.id === "string" &&
        typeof plan.title === "string" &&
        Array.isArray(plan.exerciseIds) &&
        plan.exerciseIds.every(
          (id: unknown) =>
            typeof id === "string" && exercises.some((exercise) => exercise.id === id),
        ),
    );
  } catch {
    return [];
  }
}

async function readPlans(
  tx: Parameters<Parameters<typeof writeTransaction>[0]>[0],
): Promise<RoutinePlan[]> {
  const row = await tx.getFirstAsync<{ payload: string }>(
    "SELECT payload FROM settings WHERE key=?",
    PLANS_KEY,
  );
  return parsePlans(row?.payload);
}

function validatePlan(plan: RoutinePlan): void {
  if (plan.targets) validateTargets(plan.targets, plan.exerciseIds);
  if (
    !plan.id ||
    !plan.title.trim() ||
    plan.title.length > 80 ||
    plan.exerciseIds.length < 1 ||
    plan.exerciseIds.length > 20 ||
    new Set(plan.exerciseIds).size !== plan.exerciseIds.length ||
    plan.exerciseIds.some((id) => !exercises.some((exercise) => exercise.id === id))
  )
    throw new Error("Проверьте название и упражнения в плане");
}

export async function loadWorkoutPlans(): Promise<RoutinePlan[]> {
  let result: RoutinePlan[] = [];
  await writeTransaction(async (tx) => {
    result = await readPlans(tx);
  });
  return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveWorkoutPlan(plan: RoutinePlan): Promise<RoutinePlan[]> {
  validatePlan(plan);
  let result: RoutinePlan[] = [];
  await writeTransaction(async (tx) => {
    const plans = await readPlans(tx);
    const next = plans.filter((item) => item.id !== plan.id);
    next.push(plan);
    await tx.runAsync(
      "INSERT INTO settings(key,payload) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload",
      PLANS_KEY,
      JSON.stringify(next),
    );
    result = next;
  });
  return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteWorkoutPlan(id: string): Promise<RoutinePlan[]> {
  if (!id) throw new Error("План не найден");
  let result: RoutinePlan[] = [];
  await writeTransaction(async (tx) => {
    const plans = await readPlans(tx);
    result = plans.filter((plan) => plan.id !== id);
    await tx.runAsync(
      "INSERT INTO settings(key,payload) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload",
      PLANS_KEY,
      JSON.stringify(result),
    );
  });
  return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
