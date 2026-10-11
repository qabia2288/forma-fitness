import { guardScope } from "../auth/dataScope";
import { create } from "zustand";
import type { Workout } from "../types/fitness";
import type { ExerciseTargets, ExerciseTarget } from '../types/workout';
import {
  loadActive,
  startWorkout,
  saveSet,
  matterBalance,
  finishWorkout,
  changeSet,
  setRest,
  selectExercise,
  cancelEmptyWorkout,
  updateWorkoutTarget,
  replaceWorkoutExercise,
  type SetInput,
} from "../data/database";
interface WorkoutState {
  workout: Workout | null;
  hydrated: boolean;
  busy: boolean;
  error: string | null;
  matter: number;
  edit(id: string, input: SetInput | null): Promise<boolean>;
  rest(seconds: number): Promise<void>;
  choose(exerciseId: string): Promise<void>;
  cancel(): Promise<void>;
  hydrate(): Promise<void>;
  start(title?: string, exerciseIds?: string[], targets?: ExerciseTargets): Promise<void>;
  target(id: string, target: ExerciseTarget): Promise<boolean>;
  replace(from: string, to: string): Promise<boolean>;
  addSet(input: SetInput): Promise<number | null>;
  finish(sessionRpe: number | null): Promise<Workout | null>;
}
const message = (e: unknown) =>
  e instanceof Error ? e.message : "Не удалось сохранить. Повторите попытку.";
export const useWorkoutStore = create<WorkoutState>((update, get) => ({
  workout: null,
  hydrated: false,
  busy: false,
  error: null,
  matter: 0,
  async hydrate() {
    const set = guardScope(update);
    if (get().busy) return;
    set({ busy: true, error: null });
    try {
      set({
        workout: await loadActive(),
        matter: await matterBalance(),
        hydrated: true,
      });
    } catch (e) {
      set({ error: message(e), hydrated: false });
    } finally {
      set({ busy: false });
    }
  },
  async start(title, exerciseIds, targets) {
    const set = guardScope(update);
    if (!get().hydrated || get().busy) return;
    set({ busy: true, error: null });
    try {
      set({ workout: await startWorkout(title, exerciseIds, targets) });
    } catch (e) {
      set({ error: message(e) });
    } finally {
      set({ busy: false });
    }
  },
  async addSet(input) {
    const set = guardScope(update);
    const { workout, busy, hydrated } = get();
    if (!workout || busy || !hydrated) return null;
    set({ busy: true, error: null });
    try {
      const result = await saveSet(workout.id, input);
      set({ workout: result.workout, matter: result.balance });
      return result.award;
    } catch (e) {
      set({ error: message(e) });
      return null;
    } finally {
      set({ busy: false });
    }
  },
  async edit(id, input) {
    const set = guardScope(update);
    const { workout, busy } = get();
    if (!workout || busy) return false;
    set({ busy: true, error: null });
    try {
      set({ workout: await changeSet(workout.id, id, input) });
      return true;
    } catch (e) {
      set({ error: message(e) });
      return false;
    } finally {
      set({ busy: false });
    }
  },
  async rest(seconds) {
    const set = guardScope(update);
    const { workout, busy } = get();
    if (!workout || busy) return;
    set({ busy: true, error: null });
    try {
      set({ workout: await setRest(workout.id, seconds) });
    } catch (e) {
      set({ error: message(e) });
    } finally {
      set({ busy: false });
    }
  },
  async choose(exerciseId) {
    const set = guardScope(update);
    const { workout, busy } = get();
    if (!workout || busy) return;
    set({ busy: true, error: null });
    try {
      set({ workout: await selectExercise(workout.id, exerciseId) });
    } catch (e) {
      set({ error: message(e) });
    } finally {
      set({ busy: false });
    }
  },
  async target(id, target) {
    const set = guardScope(update);
    const { workout, busy } = get();
    if (!workout || busy) return false;
    set({ busy: true, error: null });
    try { set({ workout: await updateWorkoutTarget(workout.id, id, target) }); return true; }
    catch (e) { set({ error: message(e) }); return false; }
    finally { set({ busy: false }); }
  },
  async replace(from, to) {
    const set = guardScope(update);
    const { workout, busy } = get();
    if (!workout || busy) return false;
    set({ busy: true, error: null });
    try { set({ workout: await replaceWorkoutExercise(workout.id, from, to) }); return true; }
    catch (e) { set({ error: message(e) }); return false; }
    finally { set({ busy: false }); }
  },
  async cancel() {
    const set = guardScope(update);
    const { workout, busy } = get();
    if (!workout || busy) return;
    set({ busy: true, error: null });
    try {
      await cancelEmptyWorkout(workout.id);
      set({ workout: null });
    } catch (e) {
      set({ error: message(e) });
    } finally {
      set({ busy: false });
    }
  },
  async finish(sessionRpe) {
    const set = guardScope(update);
    const { workout, busy } = get();
    if (!workout || busy) return null;
    set({ busy: true, error: null });
    try {
      const completed = await finishWorkout(workout.id, sessionRpe);
      set({ workout: null });
      return completed;
    } catch (e) {
      set({ error: message(e) });
      return null;
    } finally {
      set({ busy: false });
    }
  },
}));
