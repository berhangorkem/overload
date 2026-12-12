import type { PerformedSet, SessionEntry, SetLog } from '../../data/types';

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

/** '2 × 5–6 · RIR 1'. Data-only text (numbers + the user's intensity string). */
export function formatTarget(x: TargetLike): string {
  const reps = x.repMin === x.repMax ? `${x.repMin}` : `${x.repMin}–${x.repMax}`;
  const base = `${x.targetSets} × ${reps}`;
  const intensity = x.intensity.trim();
  return intensity ? `${base} · ${intensity}` : base;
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
  return Math.round(n * 100) / 100;
}

/** Stepper arithmetic: base ± step, rounded, never below `min`. */
export function stepValue(base: number, step: number, dir: -1 | 1, min: number): number {
  return Math.max(min, round2(base + dir * step));
}
