import type {
  DayKey, Equipment, Exercise, ISODateTime, MuscleGroup, ProgramDay, ProgramItem,
} from './types';

export const SEED_VERSION = 3;

type SeedExercise = readonly [id: string, name: string, muscleGroup: MuscleGroup, family: string, equipment: Equipment];
type FamilyRow = readonly [family: string, name: string, muscleGroup: MuscleGroup, equipment: readonly Equipment[]];

/** Seed v1 exercises, with the family/equipment added in seed v2 (§12.2). Ids never change. */
const EXERCISES: ReadonlyArray<SeedExercise> = [
  ['plate-loaded-chest-press', 'Chest Press', 'chest', 'chest-press', 'machine'],
  ['smith-low-incline-press', 'Incline Press', 'chest', 'incline-press', 'smith'],
  ['chest-fly-machine', 'Chest Fly', 'chest', 'chest-fly', 'machine'],
  ['shoulder-press-machine', 'Shoulder Press', 'shoulders', 'shoulder-press', 'machine'],
  ['lateral-raise', 'Lateral Raise', 'shoulders', 'lateral-raise', 'dumbbell'],
  ['cable-rear-delt-fly', 'Rear Delt Fly', 'shoulders', 'rear-delt-fly', 'cable'],
  ['triceps-pushdown', 'Triceps Pushdown', 'triceps', 'triceps-pushdown', 'cable'],
  ['overhead-rope-extension', 'Overhead Extension', 'triceps', 'overhead-extension', 'cable'],
  ['lat-pulldown', 'Lat Pulldown', 'back', 'lat-pulldown', 'cable'],
  ['plate-loaded-wide-grip-row', 'Wide Grip Row', 'back', 'wide-grip-row', 'machine'],
  ['cable-row', 'Cable Row', 'back', 'cable-row', 'cable'],
  ['incline-dumbbell-curl', 'Incline Dumbbell Curl', 'biceps', 'incline-curl', 'dumbbell'],
  ['dumbbell-curl', 'Preacher Curl', 'biceps', 'preacher-curl', 'dumbbell'],
  ['hammer-curl', 'Hammer Curl', 'biceps', 'hammer-curl', 'dumbbell'],
  ['leg-press', 'Leg Press', 'legs', 'leg-press', 'machine'],
  // Own single-variant family so it is not a second, indistinguishable "Leg Press · Machine".
  ['leg-press-high-feet', 'Leg Press (üstten ayak yerleşimi)', 'legs', 'leg-press-high-feet', 'machine'],
  ['leg-extension', 'Leg Extension', 'legs', 'leg-extension', 'machine'],
  ['lying-leg-curl', 'Lying Leg Curl', 'legs', 'lying-leg-curl', 'machine'],
  ['hip-adduction', 'Hip Adduction', 'legs', 'hip-adduction', 'machine'],
  ['hip-abduction', 'Hip Abduction', 'legs', 'hip-abduction', 'machine'],
  ['cable-crunch', 'Cable Crunch', 'abs', 'cable-crunch', 'cable'],
];

/** Seed v2 (§12.2): equipment variants of the program's movements. */
const V2_FAMILIES: ReadonlyArray<FamilyRow> = [
  ['chest-press', 'Chest Press', 'chest', ['barbell', 'dumbbell', 'smith']],
  ['incline-press', 'Incline Press', 'chest', ['barbell', 'dumbbell', 'machine']],
  ['chest-fly', 'Chest Fly', 'chest', ['cable', 'dumbbell']],
  ['shoulder-press', 'Shoulder Press', 'shoulders', ['barbell', 'dumbbell', 'smith']],
  ['lateral-raise', 'Lateral Raise', 'shoulders', ['cable', 'machine']],
  ['rear-delt-fly', 'Rear Delt Fly', 'shoulders', ['machine', 'dumbbell']],
  ['overhead-extension', 'Overhead Extension', 'triceps', ['dumbbell']],
  ['lat-pulldown', 'Lat Pulldown', 'back', ['machine']],
  ['wide-grip-row', 'Wide Grip Row', 'back', ['barbell']],
  ['preacher-curl', 'Preacher Curl', 'biceps', ['barbell', 'machine']],
  ['hammer-curl', 'Hammer Curl', 'biceps', ['cable']],
  ['hip-adduction', 'Hip Adduction', 'legs', ['cable']],
  ['hip-abduction', 'Hip Abduction', 'legs', ['cable']],
];

/** Seed v3 (§13.2): common gym exercises per region. Not part of the program. */
const V3_FAMILIES: ReadonlyArray<FamilyRow> = [
  ['decline-press', 'Decline Press', 'chest', ['barbell', 'dumbbell', 'machine', 'smith']],
  ['dips', 'Dips', 'chest', ['bodyweight', 'machine']],
  ['push-up', 'Push-up', 'chest', ['bodyweight']],
  ['front-raise', 'Front Raise', 'shoulders', ['dumbbell', 'cable']],
  ['upright-row', 'Upright Row', 'shoulders', ['barbell', 'cable']],
  ['face-pull', 'Face Pull', 'shoulders', ['cable']],
  ['arnold-press', 'Arnold Press', 'shoulders', ['dumbbell']],
  ['pull-up', 'Pull-up', 'back', ['bodyweight', 'machine']],
  ['chin-up', 'Chin-up', 'back', ['bodyweight']],
  ['bent-over-row', 'Bent Over Row', 'back', ['barbell', 'dumbbell', 'smith']],
  ['t-bar-row', 'T-Bar Row', 'back', ['machine']],
  ['straight-arm-pulldown', 'Straight Arm Pulldown', 'back', ['cable']],
  ['deadlift', 'Deadlift', 'back', ['barbell']],
  ['back-extension', 'Back Extension', 'back', ['bodyweight', 'machine']],
  ['shrug', 'Shrug', 'back', ['barbell', 'dumbbell', 'machine', 'smith']],
  ['biceps-curl', 'Biceps Curl', 'biceps', ['barbell', 'dumbbell', 'cable', 'machine']],
  ['concentration-curl', 'Concentration Curl', 'biceps', ['dumbbell']],
  ['skull-crusher', 'Skull Crusher', 'triceps', ['barbell', 'dumbbell']],
  ['close-grip-press', 'Close Grip Press', 'triceps', ['barbell', 'smith']],
  ['kickback', 'Kickback', 'triceps', ['dumbbell', 'cable']],
  ['squat', 'Squat', 'legs', ['barbell', 'dumbbell', 'smith']],
  ['hack-squat', 'Hack Squat', 'legs', ['machine']],
  ['lunge', 'Lunge', 'legs', ['dumbbell', 'barbell']],
  ['bulgarian-split-squat', 'Bulgarian Split Squat', 'legs', ['dumbbell', 'smith']],
  ['romanian-deadlift', 'Romanian Deadlift', 'legs', ['barbell', 'dumbbell']],
  ['seated-leg-curl', 'Seated Leg Curl', 'legs', ['machine']],
  ['hip-thrust', 'Hip Thrust', 'legs', ['barbell', 'machine', 'smith']],
  ['glute-kickback', 'Glute Kickback', 'legs', ['cable', 'machine']],
  ['standing-calf-raise', 'Standing Calf Raise', 'legs', ['machine', 'smith']],
  ['seated-calf-raise', 'Seated Calf Raise', 'legs', ['machine']],
  ['hanging-leg-raise', 'Hanging Leg Raise', 'abs', ['bodyweight']],
  ['crunch', 'Crunch', 'abs', ['bodyweight', 'machine']],
  ['ab-wheel', 'Ab Wheel', 'abs', ['bodyweight']],
];

/** id = `${family}-${equipment}` (also for single-variant bodyweight families), name = the family's display name. */
const expand = (families: ReadonlyArray<FamilyRow>): SeedExercise[] =>
  families.flatMap(([family, name, group, eqs]) => eqs.map((eq): SeedExercise => [`${family}-${eq}`, name, group, family, eq]));

/** Every seed exercise with the seed version that introduced it, in seed order. */
const ALL: ReadonlyArray<readonly [since: number, row: SeedExercise]> = [
  ...EXERCISES.map((r) => [1, r] as const),
  ...expand(V2_FAMILIES).map((r) => [2, r] as const),
  ...expand(V3_FAMILIES).map((r) => [3, r] as const),
];

/** Family/equipment of every seed exercise id (all seed versions). */
export const SEED_EXERCISE_VARIANTS: ReadonlyMap<string, { family: string; equipment: Equipment }> = new Map(
  ALL.map(([, [id, , , family, equipment]]) => [id, { family, equipment }]),
);

function toExercise([id, name, muscleGroup, family, equipment]: SeedExercise, nowIso: ISODateTime): Exercise {
  return { id, name, muscleGroup, family, equipment, createdAt: nowIso, updatedAt: nowIso, deletedAt: null };
}

/** All current seed exercises: v1 rows (with family/equipment), then v2 variants, then v3 families. */
export function seedExercises(nowIso: ISODateTime): Exercise[] {
  return ALL.map(([, r]) => toExercise(r, nowIso));
}

/** seedVersion to upgrade from: 0 with exercises present is a pre-versioning install and counts as 1. */
export function effectiveSeedVersion(seedVersion: number, exerciseCount: number): number {
  return seedVersion === 0 && exerciseCount > 0 ? 1 : seedVersion;
}

/**
 * Lossless seed upgrade fromVersion → SEED_VERSION (§12.2, §13.3). Pure; returns ONLY the rows to write:
 * - existing seed rows (deleted or not) missing `family`/`equipment` get the absent field(s) filled in;
 *   nothing else changes (name, muscleGroup, alternativeIds, deletedAt, timestamps are kept as is);
 * - when coming from < 3: `leg-press-high-feet` with family exactly 'leg-press' (the unshipped v2 mapping) moves to
 *   its own family;
 * - seed exercises introduced after `fromVersion` whose id does not exist at all (tombstones count as existing)
 *   are inserted, bypassing the duplicate-name rule (that rule is for user input).
 * User-created exercises, sessions and the program are never touched. Running it on its own output returns [].
 * NOTE (future sync): modified rows keep their `updatedAt` on purpose (no sync yet). Once last-write-wins sync
 * exists, decide whether these field fills must bump `updatedAt` to propagate.
 */
export function seedUpgradeRows(existing: readonly Exercise[], fromVersion: number, nowIso: ISODateTime): Exercise[] {
  if (fromVersion < 1 || fromVersion >= SEED_VERSION) return [];
  const out: Exercise[] = [];
  const ids = new Set<string>();
  for (const cur of existing) {
    ids.add(cur.id);
    let next = fillSeedVariantFields(cur) ?? cur;
    if (fromVersion < 3 && next.id === 'leg-press-high-feet' && next.family === 'leg-press') {
      next = { ...next, family: 'leg-press-high-feet' };
    }
    if (next !== cur) out.push(next);
  }
  for (const [since, row] of ALL) {
    if (since > fromVersion && !ids.has(row[0])) out.push(toExercise(row, nowIso));
  }
  return out;
}

/**
 * Applies the seed upgrade to a whole exercise table. Returns null when nothing is due (fresh/current/newer),
 * else the merged exercise list and the new seedVersion. Used on open and after a backup import.
 */
export function upgradeSeedExercises(
  exercises: readonly Exercise[],
  seedVersion: number,
  nowIso: ISODateTime,
): { rows: Exercise[]; seedVersion: number } | null {
  const from = effectiveSeedVersion(seedVersion, exercises.length);
  if (from < 1 || from >= SEED_VERSION) return null;
  return { rows: seedUpgradeRows(exercises, from, nowIso), seedVersion: SEED_VERSION };
}

/** Fills absent family/equipment of an existing seed row (also used by resetProgramToSeed). Null if nothing to fill. */
export function fillSeedVariantFields(cur: Exercise): Exercise | null {
  const v = SEED_EXERCISE_VARIANTS.get(cur.id);
  if (!v || (cur.family !== undefined && cur.equipment !== undefined)) return null;
  return { ...cur, family: cur.family ?? v.family, equipment: cur.equipment ?? v.equipment };
}

type SeedItem = readonly [exerciseId: string, sets: number, repMin: number, repMax: number, intensity: string];

const DAYS: ReadonlyArray<{
  id: DayKey;
  weekday: ProgramDay['weekday'];
  title: string;
  isRest: boolean;
  items: readonly SeedItem[];
}> = [
  {
    id: 'mon', weekday: 1, title: 'Göğüs / Omuz / Triceps', isRest: false,
    items: [
      ['plate-loaded-chest-press', 2, 5, 6, ''],
      ['smith-low-incline-press', 2, 5, 6, ''],
      ['chest-fly-machine', 1, 6, 8, ''],
      ['shoulder-press-machine', 2, 6, 8, ''],
      ['lateral-raise', 3, 8, 10, ''],
      ['triceps-pushdown', 2, 6, 8, ''],
      ['overhead-rope-extension', 2, 8, 10, ''],
    ],
  },
  {
    id: 'tue', weekday: 2, title: 'Sırt / Biceps', isRest: false,
    items: [
      ['lat-pulldown', 2, 6, 8, ''],
      ['plate-loaded-wide-grip-row', 3, 6, 8, ''],
      ['cable-row', 1, 8, 10, ''],
      ['incline-dumbbell-curl', 2, 6, 8, ''],
      ['dumbbell-curl', 2, 6, 8, ''],
      ['hammer-curl', 2, 8, 10, ''],
    ],
  },
  {
    id: 'wed', weekday: 3, title: 'Bacak / Karın', isRest: false,
    items: [
      ['leg-press', 2, 6, 8, ''],
      ['leg-extension', 2, 8, 10, ''],
      ['lying-leg-curl', 3, 8, 10, ''],
      ['hip-adduction', 2, 10, 12, ''],
      ['hip-abduction', 2, 10, 12, ''],
      ['cable-crunch', 3, 10, 10, ''],
    ],
  },
  { id: 'thu', weekday: 4, title: '', isRest: true, items: [] },
  {
    id: 'fri', weekday: 5, title: 'Omuz / Göğüs / Triceps', isRest: false,
    items: [
      ['shoulder-press-machine', 2, 6, 8, ''],
      ['lateral-raise', 3, 8, 10, ''],
      ['smith-low-incline-press', 2, 5, 6, ''],
      ['chest-fly-machine', 2, 6, 8, ''],
      ['cable-rear-delt-fly', 2, 8, 10, ''],
      ['triceps-pushdown', 2, 6, 8, ''],
      ['overhead-rope-extension', 2, 8, 10, ''],
    ],
  },
  {
    id: 'sat', weekday: 6, title: 'Sırt / Biceps / Bacak / Karın', isRest: false,
    items: [
      ['plate-loaded-wide-grip-row', 3, 6, 8, ''],
      ['lat-pulldown', 3, 6, 8, ''],
      ['dumbbell-curl', 2, 6, 8, ''],
      ['hammer-curl', 2, 8, 10, ''],
      ['leg-extension', 2, 6, 8, ''],
      ['lying-leg-curl', 1, 8, 10, ''],
      ['cable-crunch', 3, 10, 10, ''],
    ],
  },
  { id: 'sun', weekday: 7, title: '', isRest: true, items: [] },
];

export function seedProgram(nowIso: ISODateTime): ProgramDay[] {
  return DAYS.map((d) => ({
    id: d.id,
    weekday: d.weekday,
    title: d.title,
    isRest: d.isRest,
    items: d.items.map(
      ([exerciseId, targetSets, repMin, repMax, intensity], i): ProgramItem => ({
        id: `${d.id}-${i + 1}`,
        exerciseId,
        targetSets,
        repMin,
        repMax,
        intensity,
        note: '',
      }),
    ),
    updatedAt: nowIso,
    deletedAt: null,
  }));
}
