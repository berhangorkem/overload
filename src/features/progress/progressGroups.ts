import type { ExerciseHistoryPoint, ExerciseSummary, MuscleGroup, ProgramDay } from '../../data';

export const MUSCLE_ORDER: readonly MuscleGroup[] = [
  'chest', 'shoulders', 'back', 'biceps', 'triceps', 'legs', 'abs', 'other',
];

export type Trend = 'up' | 'same' | 'down';

export interface LastTop {
  weightKg: number;
  reps: number;
  date: string;
  trend: Trend | null; // null when there is no previous session
}

/** Last session's top set and the trend vs the previous session (by top-set weight). Points oldest → newest. */
export function lastTopAndTrend(points: ExerciseHistoryPoint[]): LastTop | null {
  const valid = points.filter((p) => p.setCount > 0);
  const last = valid[valid.length - 1];
  if (!last) return null;
  const prev = valid[valid.length - 2];
  let trend: Trend | null = null;
  if (prev) trend = last.topWeightKg > prev.topWeightKg ? 'up' : last.topWeightKg < prev.topWeightKg ? 'down' : 'same';
  return { weightKg: last.topWeightKg, reps: last.topWeightReps, date: last.date, trend };
}

export interface DaySection {
  day: ProgramDay | null; // null = "Other"
  items: ExerciseSummary[];
}

/** One section per non-rest program day (program order), then "other" for exercises with history in no day. */
export function groupByDays(program: ProgramDay[], summaries: ExerciseSummary[]): DaySection[] {
  const byId = new Map(summaries.map((s) => [s.exercise.id, s]));
  const used = new Set<string>();
  const out: DaySection[] = [];
  for (const day of [...program].sort((a, b) => a.weekday - b.weekday)) {
    if (day.isRest) continue;
    const items: ExerciseSummary[] = [];
    const seen = new Set<string>();
    for (const it of day.items) {
      const s = byId.get(it.exerciseId);
      if (!s) continue;
      used.add(it.exerciseId); // used even if filtered later: avoids leaking into "other"
      if (seen.has(it.exerciseId)) continue;
      seen.add(it.exerciseId);
      items.push(s);
    }
    if (items.length) out.push({ day, items });
  }
  const other = summaries.filter((s) => !used.has(s.exercise.id) && s.sessionCount > 0);
  if (other.length) out.push({ day: null, items: other });
  return out;
}

export interface MuscleSection {
  group: MuscleGroup;
  items: ExerciseSummary[];
}

export function groupByMuscle(summaries: ExerciseSummary[]): MuscleSection[] {
  return MUSCLE_ORDER.map((group) => ({
    group,
    items: summaries
      .filter((s) => s.exercise.muscleGroup === group)
      .sort((a, b) => a.exercise.name.localeCompare(b.exercise.name, 'tr')),
  })).filter((s) => s.items.length > 0);
}

/** Stable accordion key for a section (day id / muscle group / 'other'). */
export function daySectionKey(sec: DaySection): string {
  return sec.day?.id ?? 'other';
}

/** Parse the remembered open-set from localStorage JSON; tolerant of junk. */
export function parseOpenSet(raw: string | null): Set<string> {
  if (!raw) return new Set();
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? new Set(v.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function serializeOpenSet(open: ReadonlySet<string>): string {
  return JSON.stringify([...open]);
}

export function toggleOpen(open: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(open);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}

/** While searching every (matching) section is shown expanded; otherwise the remembered set decides. */
export function isSectionOpen(key: string, open: ReadonlySet<string>, searching: boolean): boolean {
  return searching || open.has(key);
}
