import type { Exercise, ExercisePlan, RecoveryAssessment, WorkoutSet } from '../types/fitness.ts';
import type { Resources } from '../types/game.ts';

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export function finiteRange(value: number, min: number, max: number, label: string): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${label}: ${min}–${max}`);
  return value;
}
export function validateSet(s: Pick<WorkoutSet, 'loadKg' | 'reps' | 'rpe'>): void {
  finiteRange(s.loadKg, 0, 1000, 'Вес');
  finiteRange(s.reps, 1, 100, 'Повторения');
  if (!Number.isInteger(s.reps)) throw new Error('Повторения должны быть целыми');
  if (s.rpe !== null) finiteRange(s.rpe, 1, 10, 'Оценка усилия');
}
export function effectiveLoad(s: Pick<WorkoutSet, 'loadKg'>, ex: Exercise, bodyweightKg: number): number {
  finiteRange(s.loadKg, 0, 1000, 'Вес');
  if (ex.loadMode === 'external') return s.loadKg;
  finiteRange(bodyweightKg, 1, 500, 'Масса тела');
  finiteRange(ex.bodyweightFraction, 0.01, 1, 'Доля массы тела');
  const base = bodyweightKg * ex.bodyweightFraction;
  return ex.loadMode === 'assisted' ? Math.max(0, base - s.loadKg) : base + s.loadKg;
}
export function setVolume(s: WorkoutSet, ex: Exercise, bodyweightKg: number): number {
  validateSet(s);
  return s.kind === 'warmup' ? 0 : effectiveLoad(s, ex, bodyweightKg) * s.reps;
}
// Epley estimate; deliberately limited to low-rep, sufficiently hard external-load sets.
export function estimated1Rm(loadKg: number, reps: number, rpe: number | null): number | null {
  validateSet({ loadKg, reps, rpe });
  if (loadKg === 0 || reps > 10 || rpe === null || rpe < 8) return null;
  return Math.round(loadKg * (1 + reps / 30) * 10) / 10;
}
export function workoutVolume(sets: WorkoutSet[], exercises: Exercise[], bodyweightKg: number): number {
  return sets.reduce((sum, s) => {
    const ex = exercises.find(e => e.id === s.exerciseId);
    if (!ex) throw new Error('Неизвестное упражнение');
    return sum + setVolume(s, ex, bodyweightKg);
  }, 0);
}
// Daily cumulative target, not a per-import award. Steps must already be deduplicated.
export function resourcesForDay(weightedVolume: number, steps: number): Resources {
  finiteRange(weightedVolume, 0, 1e9, 'Объём');
  finiteRange(steps, 0, 1e6, 'Шаги');
  return {
    matter: Math.floor(Math.min(200, 6 * Math.sqrt(weightedVolume / 100))),
    energy: Math.floor(Math.min(60, steps / 200)),
  };
}
export function weightedVolume(sets: WorkoutSet[], ex: Exercise, bodyweightKg: number): number {
  finiteRange(ex.difficulty, 0.5, 2, 'Сложность');
  return sets.reduce((v, s) => v + setVolume(s, ex, bodyweightKg) * ex.difficulty, 0);
}
export interface RecoveryInput {
  recentSessionLoads: number[]; // yesterday, day-2, day-3: duration minutes × perceived effort
  baselineDailyLoad: number | null; // mean over previous 28 calendar days incl. rest
  historyDays: number;
  sleepHours: number | null;
  sleepTargetHours: number; // user/age appropriate setting; never derived from game
  steps: number | null;
  baselineSteps: number | null;
  soreness: number | null; // 0..10
  perceivedFatigue: number | null; // 0..10
  painOrIllness: boolean;
}
export function recoveryIndex(i: RecoveryInput): RecoveryAssessment {
  const base = { confidence: 'limited', modelVersion: 'heuristic-v1' } as const;
  if (i.painOrIllness) return { ...base, fatigue: null, readiness: null, recommendation: 'recovery', reasons: ['Боль или недомогание: автоматическое повышение нагрузки отключено'] };
  finiteRange(i.sleepTargetHours, 6, 12, 'Цель сна');
  i.recentSessionLoads.forEach(v => finiteRange(v, 0, 10000, 'Нагрузка'));
  if (i.historyDays < 14 || i.baselineDailyLoad === null || i.baselineDailyLoad <= 0 ||
      i.sleepHours === null || i.soreness === null || i.perceivedFatigue === null ||
      i.steps === null || i.baselineSteps === null || i.recentSessionLoads.length !== 3) {
    return { ...base, confidence: 'insufficient', fatigue: null, readiness: null, recommendation: 'check-in', reasons: ['Недостаточно истории или данных: оцените самочувствие вручную'] };
  }
  finiteRange(i.baselineDailyLoad, 1, 10000, 'Базовая нагрузка');
  finiteRange(i.sleepHours, 0, 24, 'Сон');
  finiteRange(i.soreness, 0, 10, 'Болезненность мышц');
  finiteRange(i.perceivedFatigue, 0, 10, 'Усталость');
  finiteRange(i.steps, 0, 1e6, 'Шаги');
  finiteRange(i.baselineSteps, 0, 1e6, 'Базовые шаги');
  const recent = i.recentSessionLoads.reduce((a, v, day) => a + v * [1, 0.6, 0.3][day], 0) / 1.9;
  const load = clamp(recent / i.baselineDailyLoad / 2, 0, 1);
  const sleep = clamp((i.sleepTargetHours - i.sleepHours) / 3, 0, 1);
  const steps = clamp((i.steps - i.baselineSteps) / Math.max(i.baselineSteps, 3000), 0, 1);
  const fatigue = Math.round(35 * load + 25 * sleep + 15 * i.soreness / 10 + 20 * i.perceivedFatigue / 10 + 5 * steps);
  return { ...base, fatigue, readiness: 100 - fatigue,
    recommendation: fatigue >= 65 ? 'recovery' : fatigue >= 40 ? 'lighter' : 'usual',
    reasons: [`Нагрузка ${Math.round(35 * load)}/35`, `Дефицит сна ${Math.round(25 * sleep)}/25`, 'Оценка приблизительная, не медицинская диагностика'],
  };
}
export function nextPrescription(plan: ExercisePlan, sets: WorkoutSet[], recovery: RecoveryAssessment): { plan: ExercisePlan; reason: string; critical: boolean } {
  finiteRange(plan.loadKg, 0, 1000, 'Вес');
  finiteRange(plan.incrementKg, 0.01, 100, 'Шаг веса');
  finiteRange(plan.sets, 1, 20, 'Подходы');
  finiteRange(plan.minReps, 1, 100, 'Минимум повторений');
  finiteRange(plan.maxReps, plan.minReps, 100, 'Максимум повторений');
  finiteRange(plan.targetReps, plan.minReps, plan.maxReps, 'Цель повторений');
  finiteRange(plan.targetRpe, 1, 10, 'Цель усилия');
  const work = sets.filter(s => s.exerciseId === plan.exerciseId && s.kind === 'working');
  work.forEach(validateSet);
  const hold = (reason: string) => ({ plan, reason, critical: false });
  if (work.some(s => s.pain) || recovery.recommendation === 'recovery') return hold('Восстановление: автоматическая прогрессия отключена');
  if (recovery.recommendation === 'check-in') return hold('Сначала оцените самочувствие');
  if (recovery.recommendation === 'lighter') return { plan: { ...plan, sets: Math.max(1, plan.sets - 1) }, reason: 'Предложение: на один подход меньше', critical: false };
  if (work.length !== plan.sets || work.some(s => s.rpe === null || !s.techniqueOK || Math.abs(s.loadKg - plan.loadKg) > 0.001)) return hold('Нужны все плановые подходы с оценкой усилия и стабильной техникой');
  if (work.some(s => s.reps < plan.targetReps || s.rpe! > plan.targetRpe)) return hold('Повторите план; один трудный день не означает регресс');
  if (work.every(s => s.reps >= plan.maxReps) && plan.autoLoad && plan.loadKg > 0) {
    if (plan.incrementKg / plan.loadKg > 0.05 || plan.loadKg + plan.incrementKg > 1000) return hold('Доступный шаг слишком большой: нужны микродиски или ручное решение');
    return { plan: { ...plan, loadKg: Math.round((plan.loadKg + plan.incrementKg) * 1000) / 1000, targetReps: plan.minReps }, reason: 'Диапазон закрыт: предложен следующий шаг веса', critical: true };
  }
  if (plan.targetReps < plan.maxReps) return { plan: { ...plan, targetReps: plan.targetReps + 1 }, reason: '+1 повтор в каждом подходе', critical: true };
  return hold('Сохранить нагрузку; изменение варианта упражнения вручную');
}
