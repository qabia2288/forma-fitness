export interface ExerciseTarget {
  sets: number;
  minReps: number;
  maxReps: number;
  weightMode: 'total' | 'per-dumbbell';
}
export type ExerciseTargets = Record<string, ExerciseTarget>;
export interface RoutinePlan {
  id: string;
  title: string;
  exerciseIds: string[];
  targets?: ExerciseTargets;
  createdAt: string;
  updatedAt: string;
}
