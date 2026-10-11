import type { Metric } from '../health/types';
import type { Workout } from './fitness';
export interface StoredMetric {
  value: number | null;
  source: 'manual' | 'healthkit' | 'healthconnect' | null;
  status: Metric['status'] | 'empty' | 'manual';
  recordedAt: string | null;
  attemptedAt: string | null;
  sources: string[];
}
export interface Meal { id: string; name: string; kcal: number; proteinG: number | null; fatG: number | null; carbsG: number | null; createdAt: string; slot?: 'breakfast' | 'lunch' | 'dinner' | 'snack' }
export interface WaterEntry { id: string; ml: number; createdAt: string }
export interface CheckIn { energy: number; soreness: number; pain: boolean; createdAt: string }
export interface DiaryDay {
  localDay: string;
  timeZone: string;
  steps: StoredMetric;
  sleepMinutes: StoredMetric;
  activeKcal: StoredMetric;
  water: WaterEntry[];
  meals: Meal[];
  checkIn: CheckIn | null;
}
export interface Goals { steps: number | null; waterMl: number | null }
export interface RealmSnapshot {
  day: DiaryDay;
  goals: Goals;
  matter: number;
  energy: number;
  dayEnergy: number;
  workouts: Workout[];
  totalCompletedWorkouts: number;
  sleepSource: string | null;
}
export interface FitnessPreferences { name: string; focus: 'habit' | 'strength' | 'wellbeing'; restSeconds: number; onboarded: boolean }
export interface WeightEntry { localDay: string; kg: number; recordedAt: string }
export interface FitnessSummary { preferences: FitnessPreferences; weights: WeightEntry[]; workouts: Workout[]; recentMeals: Meal[]; days: DiaryDay[] }
