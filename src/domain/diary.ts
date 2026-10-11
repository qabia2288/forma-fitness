import type { DiaryDay, StoredMetric } from '../types/diary.ts';
import type { Metric, HealthSnapshot } from '../health/types.ts';
import { finiteRange } from './algorithms.ts';
import { parseDay } from './day.ts';

export const emptyMetric = (): StoredMetric => ({ value: null, source: null, status: 'empty', recordedAt: null, attemptedAt: null, sources: [] });
export function emptyDay(localDay: string, timeZone: string): DiaryDay {
  parseDay(localDay);
  return { localDay, timeZone, steps: emptyMetric(), sleepMinutes: emptyMetric(), activeKcal: emptyMetric(), water: [], meals: [], checkIn: null };
}
export function mergeMetric(old: StoredMetric, incoming: Metric, source: HealthSnapshot['provider'], capturedAt: string, max: number): StoredMetric {
  if (!Number.isFinite(Date.parse(capturedAt))) throw new Error('Неверное время импорта');
  // A delayed result must not overwrite a newer import or a manual correction.
  if (old.attemptedAt && Date.parse(capturedAt) < Date.parse(old.attemptedAt)) return old;
  if (incoming.status === 'available') {
    if (incoming.value === null) throw new Error('Пустое доступное значение');
    finiteRange(incoming.value, 0, max, 'Данные Health');
    return { value: incoming.value, source, status: 'available', recordedAt: capturedAt, attemptedAt: capturedAt, sources: incoming.sources ?? [] };
  }
  // Keep last known value, but explicitly mark it stale. No fake zero on denial/error.
  return { ...old, status: incoming.status, attemptedAt: capturedAt, sources: incoming.sources ?? [] };
}
export function mergeHealth(day: DiaryDay, snapshot: HealthSnapshot): DiaryDay {
  return { ...day,
    steps: mergeMetric(day.steps, snapshot.steps, snapshot.provider, snapshot.capturedAt, 1e6),
    sleepMinutes: mergeMetric(day.sleepMinutes, snapshot.sleepMinutes, snapshot.provider, snapshot.capturedAt, 1440),
    activeKcal: mergeMetric(day.activeKcal, snapshot.activeKcal, snapshot.provider, snapshot.capturedAt, 100000),
  };
}
export function currentMetric(m: StoredMetric): boolean { return m.status === 'available' || m.status === 'manual'; }
export function waterTotal(day: DiaryDay): number { return day.water.reduce((s, e) => s + e.ml, 0); }
export function mealTotals(day: DiaryDay) {
  return day.meals.reduce((s, m) => ({ kcal: s.kcal + m.kcal, proteinG: s.proteinG + (m.proteinG ?? 0), fatG: s.fatG + (m.fatG ?? 0), carbsG: s.carbsG + (m.carbsG ?? 0) }), { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 });
}
export function checkInMessage(day: DiaryDay): { title: string; detail: string; recovery: boolean } {
  const checkIn = day.checkIn;
  if (!checkIn) return { title: 'Как вы себя чувствуете?', detail: 'Короткая отметка самочувствия поможет выбрать темп. Точный балл готовности пока не рассчитывается.', recovery: false };
  if (checkIn.pain) return { title: 'Восстановление в приоритете', detail: 'Вы отметили боль или недомогание. Автоматическое повышение нагрузки отключено.', recovery: true };
  if (checkIn.energy <= 3 || checkIn.soreness >= 7) return { title: 'Сегодня можно спокойнее', detail: 'Вы отметили усталость. Выберите отдых или комфортную активность.', recovery: true };
  return { title: 'Самочувствие отмечено', detail: 'Выберите нагрузку, которая подходит вам сегодня.', recovery: false };
}
