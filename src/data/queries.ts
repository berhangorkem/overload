import { computeRecords, doneSets, metricsForSets } from '../domain/calc';
import type {
  Exercise,
  ExerciseHistoryPoint,
  ExerciseSummary,
  LastPerformance,
  WorkoutSession,
} from './types';

/** Newest first: date desc, then startedAt desc. */
export function compareSessionsDesc(a: WorkoutSession, b: WorkoutSession): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.startedAt !== b.startedAt) return a.startedAt < b.startedAt ? 1 : -1;
  return 0;
}

export function isCompletedLive(s: WorkoutSession): boolean {
  return s.status === 'completed' && s.deletedAt === null;
}

/** Merged done sets + joined notes of one exercise within one session. */
function exerciseInSession(s: WorkoutSession, exerciseId: string) {
  const entries = s.entries.filter((e) => e.exerciseId === exerciseId);
  const sets = entries.flatMap((e) => doneSets(e.sets));
  const note = entries
    .map((e) => e.note.trim())
    .filter((n) => n !== '')
    .join(' · ');
  return { sets, note };
}

export function lastPerformanceFrom(
  sessions: WorkoutSession[],
  exerciseId: string,
  opts?: { excludeSessionId?: string },
): LastPerformance | undefined {
  const sorted = sessions
    .filter((s) => isCompletedLive(s) && s.id !== opts?.excludeSessionId)
    .sort(compareSessionsDesc);
  for (const s of sorted) {
    const { sets, note } = exerciseInSession(s, exerciseId);
    if (sets.length > 0) return { sessionId: s.id, date: s.date, sets, note };
  }
  return undefined;
}

/** Oldest → newest, one point per session with ≥1 done set of the exercise. */
export function historyFrom(sessions: WorkoutSession[], exerciseId: string): ExerciseHistoryPoint[] {
  const points: ExerciseHistoryPoint[] = [];
  for (const s of [...sessions].filter(isCompletedLive).sort((a, b) => -compareSessionsDesc(a, b))) {
    const { sets, note } = exerciseInSession(s, exerciseId);
    if (sets.length === 0) continue;
    points.push({
      ...metricsForSets(sets),
      sessionId: s.id,
      date: s.date,
      startedAt: s.startedAt,
      sets,
      note,
    });
  }
  return points;
}

export function compareNames(a: string, b: string): number {
  return a.localeCompare(b, 'tr');
}

export function summariesFrom(exercises: Exercise[], sessions: WorkoutSession[]): ExerciseSummary[] {
  const live = sessions.filter(isCompletedLive);
  const summaries = exercises
    .filter((e) => e.deletedAt === null)
    .map((exercise): ExerciseSummary => {
      const history = historyFrom(live, exercise.id);
      return {
        exercise,
        sessionCount: history.length,
        lastDate: history.length ? history[history.length - 1].date : null,
        records: computeRecords(exercise.id, history),
      };
    });
  return summaries.sort((a, b) => {
    if (a.lastDate && b.lastDate) {
      if (a.lastDate !== b.lastDate) return a.lastDate < b.lastDate ? 1 : -1;
      return compareNames(a.exercise.name, b.exercise.name);
    }
    if (a.lastDate) return -1;
    if (b.lastDate) return 1;
    return compareNames(a.exercise.name, b.exercise.name);
  });
}
