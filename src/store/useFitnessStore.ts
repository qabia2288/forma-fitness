import { guardScope } from "../auth/dataScope";
import { create } from "zustand";
import { loadFitness } from "../data/fitnessRepository";
import type { FitnessSummary } from "../types/diary";
export const useFitnessStore = create<{
  summary: FitnessSummary | null;
  error: string | null;
  busy: boolean;
  refresh(): Promise<void>;
  run(action: () => Promise<void>): Promise<boolean>;
}>((update, get) => ({
  summary: null,
  error: null,
  busy: false,
  async refresh() {
    const set = guardScope(update);
    if (get().busy) return;
    set({ busy: true, error: null });
    try {
      set({ summary: await loadFitness() });
    } catch (e) {
      set({
        error: e instanceof Error ? e.message : "Не удалось загрузить данные",
      });
    } finally {
      set({ busy: false });
    }
  },
  async run(action) {
    const set = guardScope(update);
    if (get().busy) return false;
    set({ busy: true, error: null });
    let saved = false;
    try {
      await action();
      saved = true;
      set({ summary: await loadFitness() });
      return true;
    } catch (e) {
      set({
        error:
          (saved ? "Сохранено. Обновите экран. " : "") +
          (e instanceof Error ? e.message : "Не удалось сохранить"),
      });
      return saved;
    } finally {
      set({ busy: false });
    }
  },
}));
