import { parseDecimal } from '../../domain/format';
import type {
  ExerciseHistoryPoint,
  LastPerformance,
  PerformedSet,
  SessionEntry,
  SetLog,
} from '../../data/types';

export interface TargetLike {
  targetSets: number;
  repMin: number;
  repMax: number;
  intensity: string;
}

/** Placeholder for set `index` from last performance: same index, else the last element. */
export function placeholderFor(
  last: PerformedSet[] | undefined,
  index: number,
): PerformedSet | undefined {
  if (!last || last.length === 0) return undefined;
  return last[Math.min(Math.max(index, 0), last.length - 1)];
}

/** '2 × 5–6'. Intensity is intentionally not shown anywhere (v1.1). */
export function formatTarget(x: Omit<TargetLike, 'intensity'> & { intensity?: string }): string {
  const reps = x.repMin === x.repMax ? `${x.repMin}` : `${x.repMin}–${x.repMax}`;
  return `${x.targetSets} × ${reps}`;
}

/** Working (non warm-up) sets only. */
export function workingSetsOf<T extends { warmup?: boolean }>(sets: T[]): T[] {
  return sets.filter((s) => !s.warmup);
}

/** Done / total counts of working sets (warm-ups excluded). */
export function workingCounts(sets: Pick<SetLog, 'done' | 'warmup'>[]): { done: number; total: number } {
  const w = sets.filter((s) => !s.warmup);
  return { done: w.filter((s) => s.done).length, total: w.length };
}

/**
 * Ghost values for the set at `index`. Warm-up rows only look at EARLIER warm-up rows of the
 * current session (never last session's working sets); working rows use last session at their
 * working-set position (warm-ups do not shift it).
 */
export function placeholderForSet(
  sets: SetLog[],
  index: number,
  last: PerformedSet[] | undefined,
): PerformedSet | undefined {
  const s = sets[index];
  if (!s) return undefined;
  if (s.warmup) {
    for (let i = index - 1; i >= 0; i--) {
      const w = sets[i];
      if (w.warmup && w.weightKg !== null && w.reps !== null) {
        return { weightKg: w.weightKg, reps: w.reps };
      }
    }
    return undefined;
  }
  const workingIndex = sets.slice(0, index).filter((x) => !x.warmup).length;
  return placeholderFor(last, workingIndex);
}

/** Label for a row: "I" for warm-ups, else the 1-based working-set number. */
export function setLabel(sets: Pick<SetLog, 'warmup'>[], index: number): string {
  if (sets[index]?.warmup) return 'I';
  return String(sets.slice(0, index).filter((x) => !x.warmup).length + 1);
}

/** Weight to copy into a freshly added working set: the last working set that has a weight. */
export function weightForNewSet(sets: SetLog[]): number | null {
  for (let i = sets.length - 1; i >= 0; i--) {
    if (sets[i].warmup) continue;
    const w = sets[i].weightKg;
    if (w !== null) return w;
  }
  return null;
}

/** After set `setId` is marked done: the next later, not-done set with no weight (to prefill), or null. */
export function nextPrefillSetId(sets: SetLog[], setId: string): string | null {
  const i = sets.findIndex((s) => s.id === setId);
  if (i < 0) return null;
  if (sets[i].warmup) return null; // never copy a warm-up weight onto working sets
  for (let j = i + 1; j < sets.length; j++) {
    if (!sets[j].done && sets[j].weightKg === null) return sets[j].id;
  }
  return null;
}

/** True when any entry has a not-done set that already holds a value (it would be dropped on finish). */
export function hasUndoneSetsWithValues(entries: SessionEntry[]): boolean {
  return entries.some((e) =>
    e.sets.some((s) => !s.done && (s.weightKg !== null || s.reps !== null)),
  );
}

/** Whole minutes elapsed between two ISO timestamps (never negative). */
export function elapsedMinutes(startedAtIso: string, nowMs: number): number {
  const start = Date.parse(startedAtIso);
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((nowMs - start) / 60000));
}

/** Round to 2 decimals (weights). */
export function round2(n: number): number {
  return Math.round(n * 100) / 100 + 0; // + 0 normalises -0 to 0
}

/** Stepper arithmetic: base ± step, rounded, never below `min`. */
export function stepValue(base: number, step: number, dir: -1 | 1, min: number): number {
  return Math.max(min, round2(base + dir * step));
}

// ---------- progress / order ----------

export type EntryState = 'untouched' | 'partial' | 'done';

export function entryState(entry: Pick<SessionEntry, 'sets'>): EntryState {
  const { done, total } = workingCounts(entry.sets);
  if (done === 0) return 'untouched';
  return done >= total ? 'done' : 'partial';
}

/** First entry that is not fully done (for resuming), else the first entry. */
export function firstOpenEntryId(entries: SessionEntry[]): string | null {
  const open = entries.find((e) => entryState(e) !== 'done');
  return (open ?? entries[0])?.id ?? null;
}

/** Neighbour id to focus after removing `id` (next, else previous), or null. */
export function neighbourAfterRemoval(entries: Pick<SessionEntry, 'id'>[], id: string): string | null {
  const i = entries.findIndex((e) => e.id === id);
  if (i < 0) return null;
  return (entries[i + 1] ?? entries[i - 1])?.id ?? null;
}

// ---------- last-time for completed sessions ----------

/** Newest history point strictly before the reference session (by date, then startedAt). */
export function lastBefore(
  history: ExerciseHistoryPoint[],
  ref: { sessionId: string; date: string; startedAt: string },
): LastPerformance | undefined {
  let best: ExerciseHistoryPoint | undefined;
  for (const h of history) {
    if (h.sessionId === ref.sessionId) continue;
    const earlier = h.date < ref.date || (h.date === ref.date && h.startedAt < ref.startedAt);
    if (!earlier) continue;
    if (!best || h.date > best.date || (h.date === best.date && h.startedAt > best.startedAt)) {
      best = h;
    }
  }
  return best && best.sets.length > 0
    ? { sessionId: best.sessionId, date: best.date, sets: best.sets, note: best.note }
    : undefined;
}

// ---------- rest stopwatch math (count-up since last completed set) ----------

export const REST_STORAGE_PREFIX = 'overload.rest.';
/** A persisted start older than this is considered stale and ignored. */
export const REST_MAX_AGE_MS = 6 * 60 * 60 * 1000;

/** Whole seconds elapsed since `startAt` (never negative). */
export function elapsedSeconds(startAt: number, now: number): number {
  return Math.max(0, Math.floor((now - startAt) / 1000));
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

/** A persisted start timestamp is restored unless invalid, in the future, or stale. */
export function isStopwatchRestorable(startAt: number, now: number): boolean {
  return Number.isFinite(startAt) && startAt <= now + 1000 && now - startAt < REST_MAX_AGE_MS;
}

// ---------- rest alert (3:00) ----------

export const REST_ALERT_SECONDS = 180;
/** A beep is only allowed when the threshold was just crossed (live), not noticed late. */
export const REST_BEEP_WINDOW_MS = 2500;

export function isRestAlert(seconds: number): boolean {
  return seconds >= REST_ALERT_SECONDS;
}

/**
 * Beep exactly once per rest period, only while the page is visible and the threshold was just
 * crossed. If it passed while hidden / before a reload, only the alert style shows.
 */
export function shouldBeepAlert(p: {
  startAt: number;
  now: number;
  hidden: boolean;
  /** Page was hidden at any point since the rest started. */
  hiddenSinceStart?: boolean;
  alreadyHandled: boolean;
}): boolean {
  if (p.alreadyHandled || p.hidden || p.hiddenSinceStart) return false;
  const over = p.now - p.startAt - REST_ALERT_SECONDS * 1000;
  return over >= 0 && over < REST_BEEP_WINDOW_MS;
}

// ---------- ✓ value resolution ----------

/**
 * Values to log when ✓ is tapped. Priority per field: the text currently typed in the input
 * (iOS does not blur an input when a button is tapped, so the draft may not be committed yet),
 * then the committed value, then the last-time placeholder. Invalid / out-of-range drafts are ignored.
 */
export function resolveSetValues(
  draft: { weight: string; reps: string },
  set: Pick<SetLog, 'weightKg' | 'reps'>,
  placeholder: PerformedSet | undefined,
): { weightKg: number | null; reps: number | null } {
  const w = draft.weight.trim() === '' ? null : parseDecimal(draft.weight);
  const r = draft.reps.trim() === '' ? null : parseDecimal(draft.reps);
  const weightKg = w !== null && w >= 0 ? round2(w) : null;
  const reps = r !== null && Math.round(r) >= 1 ? Math.round(r) : null;
  return {
    weightKg: weightKg ?? set.weightKg ?? placeholder?.weightKg ?? null,
    reps: reps ?? set.reps ?? placeholder?.reps ?? null,
  };
}
