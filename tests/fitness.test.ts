import test from "node:test";
import assert from "node:assert/strict";
import { codeLoader } from "./loadCode.ts";
const input = {
  id: "set-a",
  exerciseId: "bench",
  loadKg: 60,
  reps: 10,
  rpe: null,
  kind: "working" as const,
  techniqueOK: true,
  pain: false,
};
test("edit and delete sets persist and completion accepts optional effort", async () => {
  const load = codeLoader();
  const db = await load<typeof import("../src/data/database")>(
    "../src/data/database.ts",
  );
  const w = await db.startWorkout("Моя тренировка", ["bench"]);
  await db.saveSet(w.id, input);
  const edited = await db.changeSet(w.id, input.id, { ...input, loadKg: 65 });
  assert.equal(edited.sets[0].loadKg, 65);
  assert.equal((await db.loadActive())?.sets[0].loadKg, 65);
  await assert.rejects(
    db.changeSet(w.id, input.id, { ...input, exerciseId: "squat" }),
  );
  await assert.rejects(db.changeSet(w.id, input.id, { ...input, reps: -1 }));
  await db.saveSet(w.id, { ...input, id: "set-b" });
  const deleted = await db.changeSet(w.id, input.id, null);
  assert.equal(deleted.sets.length, 1);
  assert.equal(deleted.sets[0].ordinal, 1);
  await assert.rejects(db.cancelEmptyWorkout(w.id));
  await db.finishWorkout(w.id, null);
  assert.equal(await db.loadActive(), null);
  const corrected = await db.changeSet(w.id, "set-b", { ...input, id: "set-b", loadKg: 80, reps: 5 });
  assert.equal(corrected.status, "completed");
  assert.ok(corrected.endedAt);
  assert.equal(corrected.sets[0].loadKg, 80);
  await assert.rejects(db.changeSet(w.id, "set-b", null));
});
test("completed workout corrections persist and recalculate totals without changing another workout", async () => {
  const load = codeLoader();
  const db = await load<typeof import("../src/data/database")>("../src/data/database.ts");
  const fitness = await load<typeof import("../src/data/fitnessRepository")>("../src/data/fitnessRepository.ts");
  const w = await db.startWorkout();
  await db.saveSet(w.id, input);
  await db.saveSet(w.id, { ...input, id: "second" });
  await db.finishWorkout(w.id, 7);
  const before = (await fitness.loadFitness()).workouts[0];
  const active = await db.startWorkout("Следующая");
  const balance = await db.matterBalance();
  await assert.rejects(db.changeSet(w.id, input.id, { ...input, reps: 0 }));
  await db.changeSet(w.id, input.id, { ...input, loadKg: 20 });
  await db.changeSet(w.id, "second", null);
  const saved = (await fitness.loadFitness()).workouts.find((item) => item.id === w.id)!;
  assert.equal(saved.sets.length, 1);
  assert.equal(saved.sets[0].loadKg, 20);
  assert.equal(saved.endedAt, before.endedAt);
  assert.equal(saved.sessionRpe, 7);
  assert.equal(saved.localDay, before.localDay);
  assert.equal((await db.loadActive())?.id, active.id);
  assert.ok((await db.matterBalance()) < balance);
});
test("bodyweight exercises can be recorded with zero external load", async () => {
  const load = codeLoader();
  const db = await load<typeof import("../src/data/database")>(
    "../src/data/database.ts",
  );
  const workout = await db.startWorkout("Вес тела", ["push-up"]);
  const saved = await db.saveSet(workout.id, {
    id: "bodyweight-set",
    exerciseId: "push-up",
    loadKg: 0,
    reps: 12,
    rpe: null,
    kind: "working",
    techniqueOK: true,
    pain: false,
  });
  assert.equal(saved.workout.sets[0].exerciseId, "push-up");
  assert.equal(saved.workout.sets[0].loadKg, 0);
});
test("mini-game best score persists and never decreases", async () => {
  const game = await codeLoader() <typeof import("../src/data/gameRepository")>(
    "../src/data/gameRepository.ts",
  );
  assert.equal(await game.loadMiniGameBest(), 0);
  assert.equal(await game.saveMiniGameBest(120), 120);
  assert.equal(await game.saveMiniGameBest(80), 120);
  assert.equal(await game.loadMiniGameBest(), 120);
  await assert.rejects(game.saveMiniGameBest(-1));
});
test("saved workout plans persist, update and delete", async () => {
  const plans = await codeLoader() <typeof import("../src/data/workoutPlansRepository")>(
    "../src/data/workoutPlansRepository.ts",
  );
  const first = {
    id: "plan-upper",
    title: "Верх тела",
    exerciseIds: ["bench", "row"],
    createdAt: "2026-10-01T08:00:00Z",
    updatedAt: "2026-10-01T08:00:00Z",
  };
  assert.equal((await plans.saveWorkoutPlan(first)).length, 1);
  const updated = await plans.saveWorkoutPlan({
    ...first,
    title: "Верх тела · короткий",
    exerciseIds: ["bench", "row", "ohp"],
    updatedAt: "2026-10-02T08:00:00Z",
  });
  assert.equal(updated[0].title, "Верх тела · короткий");
  assert.deepEqual((await plans.loadWorkoutPlans())[0].exerciseIds, ["bench", "row", "ohp"]);
  await assert.rejects(
    plans.saveWorkoutPlan({ ...first, id: "bad", exerciseIds: [] }),
  );
  assert.equal((await plans.deleteWorkoutPlan(first.id)).length, 0);
});
test("rest preferences and exercise selection survive repository reads", async () => {
  const load = codeLoader();
  const db = await load<typeof import("../src/data/database")>(
    "../src/data/database.ts",
  );
  const fitness = await load<typeof import("../src/data/fitnessRepository")>(
    "../src/data/fitnessRepository.ts",
  );
  await fitness.savePreferences({
    name: "Ира",
    focus: "habit",
    restSeconds: 120,
    onboarded: true,
  });
  const w = await db.startWorkout();
  await db.selectExercise(w.id, "row");
  await db.selectExercise(w.id, "row");
  assert.deepEqual((await db.loadActive())?.plannedExercises, ["row"]);
  const before = Date.now();
  await db.saveSet(w.id, input);
  assert.ok((await db.loadActive())!.restEndsAt! >= before + 120000);
  await db.setRest(w.id, 0);
  assert.equal((await db.loadActive())!.restEndsAt, null);
  await db.setRest(w.id, 30);
  assert.ok((await db.loadActive())!.restEndsAt! > Date.now());
  await assert.rejects(db.setRest(w.id, 601));
  assert.equal((await fitness.loadFitness()).preferences.name, "Ира");
});
test("optional meal macros, editing and restoring the original day keep totals accurate", async () => {
  const load = codeLoader();
  const diary = await load<typeof import("../src/data/diaryRepository")>(
    "../src/data/diaryRepository.ts",
  );
  const meal = {
    id: "m",
    name: "Завтрак",
    kcal: 300,
    proteinG: null,
    fatG: null,
    carbsG: null,
    slot: "breakfast" as const,
    createdAt: "2026-10-01T08:00:00Z",
  };
  await diary.addMeal("2026-10-01", meal);
  await diary.editMeal("2026-10-01", { ...meal, kcal: 350 });
  assert.equal((await diary.loadRealm("2026-10-01")).day.meals.length, 1);
  assert.equal((await diary.loadRealm("2026-10-01")).day.meals[0].kcal, 350);
  await diary.deleteEntry("2026-10-01", "meals", "m");
  await assert.rejects(diary.editMeal("2026-10-01", meal));
  await diary.addMeal("2026-10-01", meal);
  assert.equal((await diary.loadRealm("2026-10-02")).day.meals.length, 0);
});
test("body weight upserts one entry per day and validates input", async () => {
  const repo = await codeLoader()<
    typeof import("../src/data/fitnessRepository")
  >("../src/data/fitnessRepository.ts");
  await repo.saveWeight("2026-10-01", 70);
  await repo.saveWeight("2026-10-01", 71.5);
  assert.equal((await repo.loadFitness()).weights.length, 1);
  assert.equal((await repo.loadFitness()).weights[0].kg, 71.5);
  await assert.rejects(repo.saveWeight("2026-02-30", 70));
  await assert.rejects(repo.saveWeight("2026-10-01", NaN));
  await repo.deleteWeight("2026-10-01");
  assert.equal((await repo.loadFitness()).weights.length, 0);
});
