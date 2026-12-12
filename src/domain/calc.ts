import type {
  EntryMetrics,
  ExerciseHistoryPoint,
  ExerciseRecords,
  PerformedSet,
  PersonalRecord,
  ProgressionHint,
  SessionEntry,
  SessionStats,
  SetLog,
  WorkoutSession,
} from '../data/types';

export function epley1RM(_weightKg: number, _reps: number): number {
  throw new Error('TODO');
}
export function doneSets(_sets: SetLog[]): PerformedSet[] {
  throw new Error('TODO');
}
export function metricsForSets(_sets: PerformedSet[]): EntryMetrics {
  throw new Error('TODO');
}
export function entryMetrics(_entry: SessionEntry): EntryMetrics {
  throw new Error('TODO');
}
export function sessionStats(_session: WorkoutSession): SessionStats {
  throw new Error('TODO');
}
export function progressionHint(
  _last: PerformedSet[],
  _targetSets: number,
  _repMax: number,
  _incrementKg: number,
): ProgressionHint | null {
  throw new Error('TODO');
}
export function computeRecords(
  _exerciseId: string,
  _history: ExerciseHistoryPoint[],
): ExerciseRecords {
  throw new Error('TODO');
}
export function findNewRecords(
  _previous: ExerciseRecords,
  _point: ExerciseHistoryPoint,
): PersonalRecord[] {
  throw new Error('TODO');
}
export function roundToStep(_kg: number, _step: number): number {
  throw new Error('TODO');
}
