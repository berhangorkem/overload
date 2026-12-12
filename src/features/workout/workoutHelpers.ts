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

/** Weight to copy into a freshly added set: the last set that has a weight. */
export function weightForNewSet(sets: SetLog[]): number | null {
  for (let i = sets.length - 1; i >= 0; i--) {
    const w = sets[i].weightKg;
    if (w !== null) return w;
  }
  return null;
}

/** After set `setId` is marked done: the next later, not-done set with no weight (to prefill), or null. */
export function nextPrefillSetId(sets: SetLog[], setId: string): string | null {
  const i = sets.findIndex((s) => s.id === setId);
  if (i < 0) return null;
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
  const done = entry.sets.filter((s) => s.done).length;
  if (done === 0) return 'untouched';
  return done === entry.sets.length ? 'done' : 'partial';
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

// ---------- rest timer math ----------

export const REST_STORAGE_PREFIX = 'overload.rest.';
export const REST_HIDE_AFTER_MS = 5000;

export function restRemainingMs(endAt: number, now: number): number {
  return endAt - now;
}

/** Seconds shown on the clock: rounds up, never negative. */
export function restSecondsLeft(endAt: number, now: number): number {
  return Math.max(0, Math.ceil((endAt - now) / 1000));
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

/** Shift the end timestamp by ±seconds; if already expired, shift from `now`. */
export function adjustRestEnd(endAt: number, deltaSec: number, now: number): number {
  return Math.max(now, endAt > now ? endAt + deltaSec * 1000 : now + deltaSec * 1000);
}

/** A persisted end timestamp is worth restoring while it is not long expired. */
export function isRestRestorable(endAt: number, now: number): boolean {
  return Number.isFinite(endAt) && now - endAt < REST_HIDE_AFTER_MS;
}
