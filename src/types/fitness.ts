export type ID = string;
export type ISODateTime = string;
export interface User {
  id: ID;
  displayName: string;
  timeZone: string; // IANA, e.g. Europe/Warsaw
  birthYear: number | null;
  weightKg: number | null;
  heightCm: number | null;
  level: number; // projection of game XP, never authoritative input
  dailyTargets: { kcal: number | null; proteinG: number | null; fatG: number | null; carbsG: number | null; waterMl: number | null; steps: number | null };
  recovery: RecoveryAssessment | null;
}
export interface Exercise {
  id: ID;
  name: string;
  equipment: 'barbell' | 'dumbbell' | 'machine' | 'bodyweight';
  loadMode: 'external' | 'bodyweight' | 'assisted';
  bodyweightFraction: number; // explicit approximation, exercise-specific
  difficulty: number; // game coefficient 0.5..2, not a physiological constant
  incrementKg: number;
}
export interface WorkoutSet {
  id: ID;
  workoutId: ID;
  exerciseId: ID;
  ordinal: number;
  loadKg: number; // total external load; assisted mode = assistance
  reps: number;
  rpe: number | null; // self-reported, never inferred from weight
  kind: 'warmup' | 'working';
  completedAt: ISODateTime;
  techniqueOK: boolean;
  pain: boolean;
  estimated1RmKg: number | null;
}
export interface Workout {
  targets?: import('./workout').ExerciseTargets;
  title?: string;
  plannedExercises?: string[];
  id: ID;
  userId: ID;
  startedAt: ISODateTime;
  endedAt: ISODateTime | null;
  status: 'active' | 'completed';
  localDay: string;
  timeZone: string;
  restEndsAt: number | null; // epoch ms survives backgrounding
  sessionRpe: number | null;
  sets: WorkoutSet[];
}
export interface DailyLog {
  id: ID;
  userId: ID;
  localDay: string;
  timeZone: string;
  steps: number | null;
  sleepMinutes: number | null;
  waterMl: number;
  activeKcal: number | null;
  totalKcal: number | null; // includes basal; do not add activeKcal again
  intake: { kcal: number; proteinG: number; fatG: number; carbsG: number };
  healthSource: 'healthkit' | 'healthconnect' | 'manual' | null;
  importedAt: ISODateTime | null;
}
export interface RecoveryAssessment {
  fatigue: number | null;
  readiness: number | null;
  confidence: 'insufficient' | 'limited';
  recommendation: 'check-in' | 'usual' | 'lighter' | 'recovery';
  reasons: string[];
  modelVersion: 'heuristic-v1';
}
export interface ExercisePlan {
  exerciseId: ID;
  loadKg: number;
  sets: number;
  minReps: number;
  maxReps: number;
  targetReps: number;
  targetRpe: number;
  incrementKg: number;
  autoLoad: boolean; // only external load in v1
}
