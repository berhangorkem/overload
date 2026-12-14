// Seed v1 → v2 upgrade on open (§12.2), for both repositories. Simulates a populated v1 database (real phone data).
import { afterEach, describe, expect, it, vi } from 'vitest';
import Dexie from 'dexie';
import { AppDB } from './db';
import { DexieRepository } from './dexieRepository';
import { MemoryRepository } from './memoryRepository';
import type { Repository } from './repository';
import { SEED_VERSION, seedExercises, seedProgram } from './seed';
import { exerciseLabel } from '../domain/variants';
import { mkEntry, mkSession, mkSet, mkWarmup } from '../test/factories';
import {
  DEFAULT_SETTINGS, type ChangeEvent, type Exercise, type ProgramDay, type Settings, type WorkoutSession,
} from './types';

const T0 = '2026-09-01T08:00:00.000Z';

interface State {
  exercises: Exercise[];
  programDays: ProgramDay[];
  sessions: WorkoutSession[];
  settings: Settings;
}

/** A realistic v1 install: seed v1 rows (no family/equipment) + user edits + history. */
function v1State(): State {
  const exercises: Exercise[] = seedExercises(T0).slice(0, 21).map((e) => {
    const { family: _f, equipment: _e, ...rest } = e;
    return rest;
  });
  const at = (id: string) => exercises.findIndex((e) => e.id === id);
  // user renamed a seed exercise and set alternatives
  exercises[at('smith-low-incline-press')] = {
    ...exercises[at('smith-low-incline-press')], name: 'Smith Incline', alternativeIds: ['plate-loaded-chest-press'],
    updatedAt: '2026-10-01T00:00:00.000Z',
  };
  // user soft-deleted a seed exercise
  exercises[at('cable-row')] = { ...exercises[at('cable-row')], deletedAt: '2026-10-02T00:00:00.000Z', updatedAt: '2026-10-02T00:00:00.000Z' };
  // a tombstone whose id equals a new v2 variant id (must stay deleted, must not be re-inserted)
  exercises.push({
    id: 'lat-pulldown-machine', name: 'Old Pulldown', muscleGroup: 'back', createdAt: T0,
    updatedAt: '2026-10-03T00:00:00.000Z', deletedAt: '2026-10-03T00:00:00.000Z',
  });
  // user-created exercises
  exercises.push({ id: 'user-1', name: 'Squat', muscleGroup: 'legs', createdAt: T0, updatedAt: T0, deletedAt: null });
  exercises.push({ id: 'user-2', name: 'Dips', muscleGroup: 'triceps', createdAt: T0, updatedAt: T0, deletedAt: null, alternativeIds: ['triceps-pushdown'] });

  const programDays = seedProgram(T0);
  programDays[0] = {
    ...programDays[0],
    items: [...programDays[0].items, { id: 'mon-x', exerciseId: 'user-2', targetSets: 3, repMin: 6, repMax: 10, intensity: '', note: 'dip' }],
    updatedAt: '2026-10-04T00:00:00.000Z',
  };

  const sessions: WorkoutSession[] = [
    mkSession('2026-12-01', [
      mkEntry('smith-low-incline-press', [mkWarmup(40, 10), mkSet(80, 6), mkSet(80, 5)], { programItemId: 'mon-2', source: 'program' }),
      mkEntry('user-2', [mkSet(0, 12)]),
    ], { dayKey: 'mon', title: 'Göğüs / Omuz / Triceps' }),
    mkSession('2026-12-02', [mkEntry('cable-row', [mkSet(60, 10)])], { dayKey: 'tue', title: 'Sırt / Biceps' }),
    mkSession('2026-12-03', [mkEntry('leg-press', [mkSet(150, 8)])], { deletedAt: '2026-12-03T12:00:00.000Z' }),
    mkSession('2026-12-14', [mkEntry('lateral-raise', [mkSet(10, 10, false)])], { status: 'in_progress', finishedAt: null }),
  ];

  return {
    exercises, programDays, sessions,
    settings: { ...DEFAULT_SETTINGS, seedVersion: 1, language: 'en', weightIncrementKg: 5, lastExportAt: '2026-12-10T00:00:00.000Z' },
  };
}

const ALL_SEED = seedExercises(T0);
const SINCE = new Map(ALL_SEED.map((e, i) => [e.id, i < 21 ? 1 : i < 44 ? 2 : 3]));

/** v2 install (v2 never shipped, but test it): v1 data after the v2 step, with the old leg-press-high-feet mapping. */
function v2State(): State {
  const st = v1State();
  const seedById = new Map(ALL_SEED.map((e) => [e.id, e]));
  const exercises = st.exercises.map((e) => {
    const s = seedById.get(e.id);
    if (!s) return e;
    return { ...e, family: e.id === 'leg-press-high-feet' ? 'leg-press' : s.family, equipment: s.equipment };
  });
  for (const v of ALL_SEED.slice(21, 44)) if (!exercises.some((e) => e.id === v.id)) exercises.push(v);
  return { ...st, exercises, settings: { ...st.settings, seedVersion: 2 } };
}

function checkUpgraded(before: State, after: State, from: number): void {
  expect(after.settings).toEqual({ ...before.settings, seedVersion: SEED_VERSION });
  expect(after.sessions).toEqual(before.sessions);
  expect(after.programDays).toEqual(before.programDays);
  const seedById = new Map(ALL_SEED.map((e) => [e.id, e]));
  const afterById = new Map(after.exercises.map((e) => [e.id, e]));
  for (const b of before.exercises) {
    const a = afterById.get(b.id);
    const s = seedById.get(b.id);
    if (!s) {
      expect(a).toEqual(b); // user-created: untouched
      continue;
    }
    let family = b.family ?? s.family;
    if (from < 3 && b.id === 'leg-press-high-feet' && family === 'leg-press') family = 'leg-press-high-feet';
    expect(a).toEqual({ ...b, family, equipment: b.equipment ?? s.equipment });
  }
  expect(afterById.get('smith-low-incline-press')).toMatchObject({ name: 'Smith Incline', family: 'incline-press', equipment: 'smith' });
  expect(afterById.get('leg-press-high-feet')?.family).toBe('leg-press-high-feet');
  expect(afterById.get('cable-row')?.deletedAt).toBe('2026-10-02T00:00:00.000Z');
  expect(afterById.get('lat-pulldown-machine')).toMatchObject({ name: 'Old Pulldown', deletedAt: '2026-10-03T00:00:00.000Z' });
  const added = after.exercises.filter((e) => !before.exercises.some((b) => b.id === e.id));
  const expected = ALL_SEED.filter((e) => SINCE.get(e.id)! > from && !before.exercises.some((b) => b.id === e.id));
  expect(added.map((e) => e.id).sort()).toEqual(expected.map((e) => e.id).sort());
  for (const e of added) expect(e).toMatchObject({ ...seedById.get(e.id), createdAt: e.createdAt, updatedAt: e.updatedAt });
  expect(after.exercises).toHaveLength(before.exercises.length + expected.length);
}

const byId = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
async function dump(r: Repository): Promise<State> {
  const d = (await r.exportAll()).data;
  return { exercises: byId(d.exercises), programDays: d.programDays, sessions: byId(d.sessions), settings: d.settings };
}
const norm = (s: State): State => ({ ...s, exercises: byId(s.exercises), sessions: byId(s.sessions) });

interface Harness {
  name: string;
  /** Opens a repository over the given stored state (or over the previous instance's storage if omitted). */
  open(state?: State): Promise<Repository>;
  cleanup(): Promise<void>;
}

function memoryHarness(): Harness {
  let last: MemoryRepository | null = null;
  return {
    name: 'MemoryRepository',
    async open(state) {
      const init = state ?? (last ? (await last.exportAll()).data : undefined);
      last = new MemoryRepository(init);
      return last;
    },
    async cleanup() {},
  };
}

function dexieHarness(): Harness {
  const dbName = `overload-upgrade-${Math.random().toString(36).slice(2)}`;
  const open: DexieRepository[] = [];
  return {
    name: 'DexieRepository',
    async open(state) {
      for (const r of open) r.database.close();
      if (state) {
        await Dexie.delete(dbName);
        const db = new AppDB(dbName);
        await db.open();
        await db.exercises.bulkAdd(structuredClone(state.exercises));
        await db.programDays.bulkAdd(structuredClone(state.programDays));
        await db.sessions.bulkAdd(structuredClone(state.sessions));
        await db.settings.bulkAdd(
          (Object.keys(state.settings) as (keyof Settings)[]).map((key) => ({ key, value: state.settings[key], updatedAt: T0 })),
        );
        db.close();
      }
      const r = new DexieRepository(dbName);
      open.push(r);
      return r;
    },
    async cleanup() {
      for (const r of open) r.database.close();
      await Dexie.delete(dbName);
    },
  };
}

for (const make of [memoryHarness, dexieHarness]) {
  describe(`seed upgrade on open: ${make().name}`, () => {
    let h: Harness;
    afterEach(async () => {
      vi.restoreAllMocks();
      await h.cleanup();
    });

    it('v1 → 3 is lossless on a populated database and emits all once', async () => {
      h = make();
      const before = v1State();
      const r = await h.open(before);
      const events: ChangeEvent[] = [];
      r.subscribe((e) => events.push(e));
      await r.init();
      expect(events).toEqual([{ table: 'all' }]);
      checkUpgraded(norm(before), await dump(r), 1);
      // the app keeps working on upgraded data
      expect((await r.getActiveSession())?.entries[0].exerciseId).toBe('lateral-raise');
      expect(await r.getExerciseHistory('smith-low-incline-press')).toHaveLength(1);
      expect(await r.getExercise('cable-row')).toBeUndefined();
      expect(await r.getExercise('lat-pulldown-machine')).toBeUndefined();
      expect((await r.getExercise('incline-press-dumbbell'))?.name).toBe('Incline Press');
      expect((await r.getExercise('ab-wheel-bodyweight'))?.equipment).toBe('bodyweight');
      expect((await r.getProgramDay('mon')).items.map((i) => i.exerciseId)).toContain('user-2');
    });

    it('v2 → 3 is lossless, adds only v3 rows and fixes leg-press-high-feet', async () => {
      h = make();
      const before = v2State();
      expect(before.exercises.find((e) => e.id === 'leg-press-high-feet')?.family).toBe('leg-press');
      const r = await h.open(before);
      await r.init();
      checkUpgraded(norm(before), await dump(r), 2);
    });

    it('seedVersion 0 with exercises present is upgraded like v1', async () => {
      h = make();
      const st = v1State();
      const r = await h.open({ ...st, settings: { ...st.settings, seedVersion: 0 } });
      await r.init();
      checkUpgraded(norm({ ...st, settings: { ...st.settings, seedVersion: 0 } }), await dump(r), 1);
    });

    it('name collision with a user exercise: seed row inserted, user exercise stays editable', async () => {
      h = make();
      const r = await h.open(v1State());
      await r.init();
      const all = await r.listExercises();
      const user = all.find((e) => e.id === 'user-1')!;
      expect(user.name).toBe('Squat');
      expect(all.filter((e) => e.name === 'Squat').map((e) => e.id).sort()).toEqual(['squat-barbell', 'squat-dumbbell', 'squat-smith', 'user-1']);
      expect(exerciseLabel(user, all)).toEqual({ name: 'Squat', equipment: null });
      expect(exerciseLabel(all.find((e) => e.id === 'squat-smith')!, all).equipment).toBe('Smith');
      // rename dialog re-sends the unchanged name: must not be NAME_DUPLICATE
      expect(await r.updateExercise('user-1', { name: 'Squat', muscleGroup: 'legs' })).toMatchObject({ name: 'Squat' });
      expect((await r.updateExercise('user-1', { name: ' squat ' })).name).toBe('squat');
      expect((await r.updateExercise('user-1', { muscleGroup: 'other' })).muscleGroup).toBe('other');
      await expect(r.updateExercise('user-1', { name: 'Deadlift' })).rejects.toMatchObject({ code: 'VALIDATION', message: 'NAME_DUPLICATE' });
      expect((await r.updateExercise('user-1', { name: 'Front Squat' })).name).toBe('Front Squat');
      // back to the shared name is a real change now → checked again
      await expect(r.updateExercise('user-1', { name: 'Squat' })).rejects.toMatchObject({ message: 'NAME_DUPLICATE' });
    });

    it('second open is a no-op', async () => {
      h = make();
      const r1 = await h.open(v1State());
      await r1.init();
      const once = await dump(r1);
      const r2 = await h.open();
      const events: ChangeEvent[] = [];
      r2.subscribe((e) => events.push(e));
      await r2.init();
      expect(events).toEqual([]);
      expect(await dump(r2)).toEqual(once);
    });

    it('re-running the upgrade over already upgraded rows changes nothing but seedVersion', async () => {
      h = make();
      const r1 = await h.open(v1State());
      await r1.init();
      const once = await dump(r1);
      for (const v of [1, 2]) {
        const r2 = await h.open({ ...once, settings: { ...once.settings, seedVersion: v } });
        await r2.init();
        expect(await dump(r2)).toEqual(once);
      }
    });

    it('a newer seedVersion is left alone', async () => {
      h = make();
      const st = v1State();
      const r = await h.open({ ...st, settings: { ...st.settings, seedVersion: SEED_VERSION + 1 } });
      await r.init();
      const d = await dump(r);
      expect(d.exercises).toEqual(norm(st).exercises);
      expect(d.settings.seedVersion).toBe(SEED_VERSION + 1);
    });

    it('fresh install (seedVersion 0, empty) seeds the current version directly', async () => {
      h = make();
      const r = await h.open();
      await r.init();
      const d = await dump(r);
      expect(d.settings.seedVersion).toBe(3);
      expect(d.exercises).toHaveLength(106);
      expect(d.exercises.every((e) => e.family && e.equipment)).toBe(true);
    });

    it('importing an older backup runs the same upgrade inside the import', async () => {
      h = make();
      const r = await h.open();
      await r.init();
      const events: ChangeEvent[] = [];
      r.subscribe((e) => events.push(e));
      for (const [st, from] of [[v1State(), 1], [v2State(), 2]] as const) {
        const file = { app: 'overload', formatVersion: 1, exportedAt: T0, dbSchemaVersion: 1, data: structuredClone(st) };
        await r.importAll(JSON.parse(JSON.stringify(file)));
        checkUpgraded(norm(st), await dump(r), from);
      }
      const st0 = v1State();
      await r.importAll(JSON.parse(JSON.stringify({ app: 'overload', formatVersion: 1, data: { ...st0, settings: { ...st0.settings, seedVersion: 0 } } })));
      expect((await dump(r)).settings.seedVersion).toBe(3);
      expect(await r.getExercise('squat-barbell')).toBeDefined();
      expect(events).toEqual([{ table: 'all' }, { table: 'all' }, { table: 'all' }]);
    });

    it('backup import stores family trimmed', async () => {
      h = make();
      const r = await h.open();
      await r.init();
      const file = JSON.parse(JSON.stringify(await r.exportAll()));
      file.data.exercises.push({ id: 'u-x', name: 'Zercher', muscleGroup: 'legs', family: '  zercher  ', equipment: 'barbell', createdAt: T0, updatedAt: T0, deletedAt: null });
      await r.importAll(file);
      expect((await r.getExercise('u-x'))?.family).toBe('zercher');
    });
  });
}

describe('seed upgrade failure (Dexie)', () => {
  let h: Harness;
  afterEach(async () => {
    vi.restoreAllMocks();
    await h.cleanup();
  });

  it('does not block init, rolls back atomically, keeps seedVersion and retries on next open', async () => {
    h = dexieHarness();
    const before = v1State();
    const r = (await h.open(before)) as DexieRepository;
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    // exercises are written first, then the settings put fails → whole transaction must roll back
    r.database.settings.put = (() => Promise.reject(new Error('boom'))) as never;
    await expect(r.init()).resolves.toBeUndefined();
    expect(err).toHaveBeenCalled();
    const d = await dump(r);
    expect(d.settings.seedVersion).toBe(1);
    expect(d.exercises).toEqual(norm(before).exercises);
    expect(await r.listSessions()).toHaveLength(2); // app usable

    const r2 = await h.open();
    await r2.init();
    checkUpgraded(norm(before), await dump(r2), 1);
  });
});
