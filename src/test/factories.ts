import type {
  ExerciseHistoryPoint, SessionEntry, SetLog, WorkoutSession,
} from '../data/types';
import { metricsForSets } from '../domain/calc';

let n = 0;
export const uid = (p = 'id') => `${p}-${++n}`;

export function mkSet(weightKg: number | null, reps: number | null, done = true): SetLog {
  return { id: uid('set'), weightKg, reps, done, doneAt: done ? '2026-01-01T10:00:00.000Z' : null };
}

export function mkEntry(exerciseId: string, sets: SetLog[], extra: Partial<SessionEntry> = {}): SessionEntry {
  return {
    id: uid('entry'), exerciseId, programItemId: null, source: 'added', originalExerciseId: null,
    targetSets: 3, repMin: 8, repMax: 12, intensity: '', note: '', sets, ...extra,
  };
}

export function mkSession(
  date: string, entries: SessionEntry[], extra: Partial<WorkoutSession> = {},
): WorkoutSession {
  return {
    id: uid('sess'), date, dayKey: null, title: null, status: 'completed',
    startedAt: `${date}T10:00:00.000Z`, finishedAt: `${date}T11:00:00.000Z`, note: '', entries,
    exerciseIds: [...new Set(entries.map((e) => e.exerciseId))],
    updatedAt: `${date}T11:00:00.000Z`, deletedAt: null, ...extra,
  };
}

export function mkPoint(
  date: string, sets: { weightKg: number; reps: number }[], extra: Partial<ExerciseHistoryPoint> = {},
): ExerciseHistoryPoint {
  return {
    ...metricsForSets(sets), sessionId: `s-${date}`, date, startedAt: `${date}T10:00:00.000Z`,
    sets, note: '', ...extra,
  };
}

export function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
}

export function mkWarmup(weightKg: number | null, reps: number | null, done = true): SetLog {
  return { ...mkSet(weightKg, reps, done), warmup: true };
}
