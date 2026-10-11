import { guardScope, getScopeGeneration } from "../auth/dataScope";
import { create } from 'zustand';
import * as repo from '../data/diaryRepository';
import { localDay } from '../domain/day';
import type { RealmSnapshot } from '../types/diary';
import { importHealthDay } from '../health/importDay';
interface DiaryState {
  day: string; snapshot: RealmSnapshot | null; busy: boolean; error: string | null; message: string | null;
  selectDay(day: string): Promise<void>;
  refresh(): Promise<void>;
  mutate(action: (day: string) => Promise<void>, message: string): Promise<boolean>;
  importHealth(authorize?: boolean): Promise<void>;
}
const errorMessage = (e: unknown) => e instanceof Error ? e.message : 'Не удалось выполнить действие. Повторите попытку.';
export const useDiaryStore = create<DiaryState>((update, get) => ({
  day: localDay(), snapshot: null, busy: false, error: null, message: null,
  async selectDay(day) {
    const set = guardScope(update);
    if (get().busy) return;
    set({ day, busy: true, error: null, message: null, snapshot: null });
    try { set({ snapshot: await repo.loadRealm(day) }); }
    catch (e) { set({ error: errorMessage(e) }); }
    finally { set({ busy: false }); }
  },
  async refresh() {
    const set = guardScope(update);
    if (get().busy) return;
    set({ busy: true, error: null });
    try { set({ snapshot: await repo.loadRealm(get().day) }); }
    catch (e) { set({ error: errorMessage(e) }); }
    finally { set({ busy: false }); }
  },
  async mutate(action, message) {
    const set = guardScope(update);
    if (get().busy || !get().snapshot) return false;
    const day = get().day;
    set({ busy: true, error: null, message: null });
    let committed = false;
    try {
      await action(day); committed = true;
      set({ snapshot: await repo.loadRealm(day), message });
      return true;
    } catch (e) {
      set({ error: committed ? `Сохранено, но экран не обновился. Нажмите «Обновить». ${errorMessage(e)}` : errorMessage(e) });
      return committed; // do not duplicate a committed meal/water event after a read failure
    } finally { set({ busy: false }); }
  },
  async importHealth(authorize = false) {
    const set = guardScope(update);
    const generation = getScopeGeneration();
    if (get().busy || !get().snapshot) return;
    const { day, snapshot } = get();
    set({ busy: true, error: null, message: null });
    try {
      // Native module loads only after an explicit Health action, inside error handling.
      const { health } = await import('../health/health');
      const result = await importHealthDay(health, day, snapshot!.sleepSource, authorize, async (...args) => {
        if (generation !== getScopeGeneration()) throw new Error('Аккаунт изменился');
        return repo.applyHealth(...args);
      });
      const complete = [result.steps, result.sleepMinutes, result.activeKcal].every(m => m.status === 'available');
      set({ snapshot: await repo.loadRealm(day), message: complete ? 'Данные Health обновлены' : 'Импорт завершён частично. Проверьте статусы показателей ниже.' });
    } catch (e) { set({ error: `Health: ${errorMessage(e)}` }); }
    finally { set({ busy: false }); }
  },
}));
