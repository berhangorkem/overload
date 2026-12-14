import type { Equipment } from '../../data/types';
import { equipmentRank as variantsRank } from '../../domain/variants';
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

/** Variants order (barbell … bodyweight last); exercises without equipment come first. */
const equipmentRank = (e: Equipment | undefined): number => (e === undefined ? -1 : variantsRank(e));

/** Name, then equipment order (barbell, dumbbell, machine, smith, cable). */
export function compareVariants(a: ExerciseSummary, b: ExerciseSummary): number {
  return (
    a.exercise.name.localeCompare(b.exercise.name, 'tr') ||
    equipmentRank(a.exercise.equipment) - equipmentRank(b.exercise.equipment)
  );
}

export function groupByMuscle(summaries: ExerciseSummary[]): MuscleSection[] {
  return MUSCLE_ORDER.map((group) => ({
    group,
    items: summaries
      .filter((s) => s.exercise.muscleGroup === group)
      .sort(compareVariants),
  })).filter((s) => s.items.length > 0);
}

export interface FamilyRow {
  key: string;
  /** Variants shown under the row: logged first (equipment order), then the rest (equipment order). */
  items: ExerciseSummary[];
  /** Most recently performed variant (falls back to the first item). Represents the family row. */
  lead: ExerciseSummary;
  /** Family row title: the shortest variant name. */
  title: string;
  /** True when the family has 2+ variants overall (even if search narrowed `items` to fewer). */
  multi: boolean;
}

/**
 * Sub-row label: just the equipment normally; name + equipment when the variant's name differs from the
 * family title or its equipment is not unique among the family's variants (or it has no equipment label).
 */
export function variantLabel(
  row: FamilyRow,
  s: ExerciseSummary,
  equipmentLabel: string | null,
): { name: string | null; equipment: string | null } {
  const sameEquip = row.items.filter((i) => i.exercise.equipment === s.exercise.equipment).length;
  const plain = equipmentLabel !== null && s.exercise.name === row.title && sameEquip <= 1;
  return { name: plain ? null : s.exercise.name, equipment: equipmentLabel };
}

/** One row per movement family (same `family`); no-family exercises are single rows. Sorted by lead name. */
export function groupFamilies(summaries: ExerciseSummary[], all: ExerciseSummary[] = summaries): FamilyRow[] {
  const totals = new Map<string, number>();
  for (const s of all) {
    if (s.exercise.family) totals.set(s.exercise.family, (totals.get(s.exercise.family) ?? 0) + 1);
  }
  const buckets = new Map<string, ExerciseSummary[]>();
  for (const s of summaries) {
    const key = s.exercise.family ? `fam:${s.exercise.family}` : `ex:${s.exercise.id}`;
    const b = buckets.get(key);
    if (b) b.push(s);
    else buckets.set(key, [s]);
  }
  const rows: FamilyRow[] = [];
  for (const [key, list] of buckets) {
    const items = [...list].sort(
      (a, b) =>
        Number(b.sessionCount > 0) - Number(a.sessionCount > 0) ||
        equipmentRank(a.exercise.equipment) - equipmentRank(b.exercise.equipment) ||
        a.exercise.name.localeCompare(b.exercise.name, 'tr'),
    );
    let lead = items[0];
    for (const s of items) {
      if (s.lastDate && (!lead.lastDate || s.lastDate > lead.lastDate)) lead = s;
    }
    const fam = lead.exercise.family;
    const title = items.reduce((m, s) => (s.exercise.name.length < m.length ? s.exercise.name : m), items[0].exercise.name);
    rows.push({ key, items, lead, title, multi: fam ? (totals.get(fam) ?? 0) >= 2 : false });
  }
  return rows.sort((a, b) => a.title.localeCompare(b.title, 'tr'));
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
