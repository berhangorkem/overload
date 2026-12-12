import type { DayKey, Exercise, ISODateTime, MuscleGroup, ProgramDay, ProgramItem } from './types';

export const SEED_VERSION = 1;

const EXERCISES: ReadonlyArray<readonly [string, string, MuscleGroup]> = [
  ['plate-loaded-chest-press', 'Plate Loaded Chest Press', 'chest'],
  ['smith-low-incline-press', 'Smith Machine Low Incline Press', 'chest'],
  ['chest-fly-machine', 'Chest Fly Machine', 'chest'],
  ['shoulder-press-machine', 'Shoulder Press Machine', 'shoulders'],
  ['lateral-raise', 'Lateral Raise', 'shoulders'],
  ['cable-rear-delt-fly', 'Cable Rear Delt Fly', 'shoulders'],
  ['triceps-pushdown', 'Triceps Pushdown', 'triceps'],
  ['overhead-rope-extension', 'Overhead Rope Extension', 'triceps'],
  ['lat-pulldown', 'Lat Pulldown', 'back'],
  ['plate-loaded-wide-grip-row', 'Plate Loaded Wide Grip Row', 'back'],
  ['cable-row', 'Cable Row', 'back'],
  ['incline-dumbbell-curl', 'Incline Dumbbell Curl', 'biceps'],
  ['dumbbell-curl', 'Dumbbell Curl', 'biceps'],
  ['hammer-curl', 'Hammer Curl', 'biceps'],
  ['leg-press', 'Leg Press', 'legs'],
  ['leg-press-high-feet', 'Leg Press (üstten ayak yerleşimi)', 'legs'],
  ['leg-extension', 'Leg Extension', 'legs'],
  ['lying-leg-curl', 'Lying Leg Curl', 'legs'],
  ['cable-crunch', 'Cable Crunch', 'abs'],
];

export function seedExercises(nowIso: ISODateTime): Exercise[] {
  return EXERCISES.map(([id, name, muscleGroup]) => ({
    id,
    name,
    muscleGroup,
    createdAt: nowIso,
    updatedAt: nowIso,
    deletedAt: null,
  }));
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
      ['plate-loaded-chest-press', 2, 5, 6, 'RIR 1'],
      ['smith-low-incline-press', 2, 5, 6, 'RIR 1'],
      ['chest-fly-machine', 1, 6, 8, 'Failure'],
      ['shoulder-press-machine', 2, 6, 8, 'RIR 1'],
      ['lateral-raise', 3, 8, 10, 'Failure'],
      ['triceps-pushdown', 2, 6, 8, 'Failure'],
      ['overhead-rope-extension', 2, 8, 10, 'Failure'],
    ],
  },
  {
    id: 'tue', weekday: 2, title: 'Sırt / Biceps', isRest: false,
    items: [
      ['lat-pulldown', 2, 6, 8, 'RIR 1-Failure'],
      ['plate-loaded-wide-grip-row', 3, 6, 8, 'RIR 1-Failure'],
      ['cable-row', 1, 8, 10, 'Failure'],
      ['incline-dumbbell-curl', 2, 6, 8, 'Failure'],
      ['dumbbell-curl', 2, 6, 8, 'Failure'],
      ['hammer-curl', 2, 8, 10, 'Failure'],
    ],
  },
  {
    id: 'wed', weekday: 3, title: 'Bacak / Karın', isRest: false,
    items: [
      ['leg-press', 2, 6, 8, 'RIR 1-2'],
      ['leg-press-high-feet', 2, 10, 12, ''],
      ['leg-extension', 2, 8, 10, 'Failure'],
      ['lying-leg-curl', 3, 8, 10, 'RIR 1'],
      ['cable-crunch', 3, 10, 10, ''],
    ],
  },
  { id: 'thu', weekday: 4, title: '', isRest: true, items: [] },
  {
    id: 'fri', weekday: 5, title: 'Omuz / Göğüs / Triceps', isRest: false,
    items: [
      ['shoulder-press-machine', 2, 6, 8, 'RIR 1'],
      ['lateral-raise', 3, 8, 10, 'Failure'],
      ['smith-low-incline-press', 2, 5, 6, 'RIR 1'],
      ['chest-fly-machine', 2, 6, 8, 'Failure'],
      ['cable-rear-delt-fly', 2, 8, 10, 'Failure'],
      ['triceps-pushdown', 2, 6, 8, 'Failure'],
      ['overhead-rope-extension', 2, 8, 10, 'Failure'],
    ],
  },
  {
    id: 'sat', weekday: 6, title: 'Sırt / Biceps / Bacak / Karın', isRest: false,
    items: [
      ['plate-loaded-wide-grip-row', 3, 6, 8, 'RIR 1-Failure'],
      ['lat-pulldown', 3, 6, 8, 'RIR 1-Failure'],
      ['dumbbell-curl', 2, 6, 8, 'Failure'],
      ['hammer-curl', 2, 8, 10, 'Failure'],
      ['leg-extension', 2, 6, 8, 'Failure'],
      ['lying-leg-curl', 1, 8, 10, 'Failure'],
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
