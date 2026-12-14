import { describe, expect, it } from 'vitest';
import { MemoryRepository } from './memoryRepository';
import { RepoError, type Repository } from './repository';
import { mkEntry, mkSet } from '../test/factories';
import { addEntry, swapEntryExercise, updateSet } from '../domain/sessionOps';
import { addProgramItem } from '../domain/programOps';
import type { ChangeEvent, WorkoutSession } from './types';
import { seedExercises } from './seed';

export const SEED_COUNT = seedExercises('2026-01-01T00:00:00.000Z').length;

async function expectRepoError(p: Promise<unknown>, code: string, message?: string) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(RepoError);
    expect((e as RepoError).code).toBe(code);
    if (message) expect((e as RepoError).message).toBe(message);
    return;
  }
  throw new Error(`expected RepoError ${code}`);
}

/** Log `weight × reps` (one done set) for the given exercise into a session. */
function logSet(s: WorkoutSession, exerciseId: string, w: number, r: number): WorkoutSession {
  let out = s;
  let entry = out.entries.find((e) => e.exerciseId === exerciseId);
  if (!entry) {
    out = addEntry(out, { id: exerciseId }, { targetSets: 1 });
    entry = out.entries[out.entries.length - 1];
  }
  return updateSet(out, entry.id, entry.sets[0].id, { weightKg: w, reps: r, done: true });
}

export function runRepositoryContract(name: string, makeRepo: () => Promise<Repository>): void {
  describe(`Repository contract: ${name}`, () => {
    async function fresh(): Promise<Repository> {
      const r = await makeRepo();
      await r.init();
      return r;
    }

    it('init seeds all seed exercises + 7 days, idempotent', async () => {
      const r = await fresh();
      await r.init();
      expect(await r.listExercises()).toHaveLength(SEED_COUNT);
      const program = await r.getProgram();
      expect(program.map((d) => d.id)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
      expect(program[0].items).toHaveLength(7);
      expect(program[3]).toMatchObject({ title: '', isRest: true });
      expect((await r.getSettings()).seedVersion).toBe(3);
      expect((await r.getProgramDay('mon')).title).toBe('Göğüs / Omuz / Triceps');
    });

    it('listExercises sorted by name (tr collation)', async () => {
      const r = await fresh();
      const names = (await r.listExercises()).map((e) => e.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'tr')));
    });

    it('createExercise / updateExercise validate names', async () => {
      const r = await fresh();
      const ex = await r.createExercise({ name: '  Zercher ', muscleGroup: 'legs' });
      expect(ex).toMatchObject({ name: 'Zercher', muscleGroup: 'legs', deletedAt: null });
      expect(await r.getExercise(ex.id)).toEqual(ex);
      await expectRepoError(r.createExercise({ name: '   ', muscleGroup: 'legs' }), 'VALIDATION', 'NAME_BLANK');
      await expectRepoError(r.createExercise({ name: 'zercher', muscleGroup: 'legs' }), 'VALIDATION', 'NAME_DUPLICATE');
      await expectRepoError(r.createExercise({ name: 'LATERAL RAİSE', muscleGroup: 'legs' }), 'VALIDATION', 'NAME_DUPLICATE');
      const up = await r.updateExercise(ex.id, { name: 'Back Zercher', muscleGroup: 'other' });
      expect(up).toMatchObject({ name: 'Back Zercher', muscleGroup: 'other' });
      expect((await r.updateExercise(ex.id, { name: 'back zercher' })).name).toBe('back zercher'); // self is not a duplicate
      await expectRepoError(r.updateExercise(ex.id, { name: 'Lateral Raise' }), 'VALIDATION', 'NAME_DUPLICATE');
      await expectRepoError(r.updateExercise('nope', { name: 'x' }), 'NOT_FOUND');
      expect(await r.getExercise('nope')).toBeUndefined();
    });

    it('startSession(mon) snapshots 7 entries; second start throws', async () => {
      const r = await fresh();
      const s = await r.startSession('mon', '2026-12-07');
      expect(s).toMatchObject({ dayKey: 'mon', status: 'in_progress', date: '2026-12-07', title: 'Göğüs / Omuz / Triceps' });
      expect(s.entries).toHaveLength(7);
      expect(s.entries[4]).toMatchObject({ exerciseId: 'lateral-raise', targetSets: 3, repMin: 8, repMax: 10, intensity: '' });
      expect(s.entries[4].sets).toHaveLength(3);
      expect(await r.getActiveSession()).toEqual(s);
      await expectRepoError(r.startSession('tue'), 'ACTIVE_SESSION_EXISTS');
      await expectRepoError(r.startSession(null), 'ACTIVE_SESSION_EXISTS');
    });

    it('startSession(null) and untitled day give title null', async () => {
      const r = await fresh();
      const free = await r.startSession(null);
      expect(free).toMatchObject({ dayKey: null, title: null, entries: [] });
      expect(free.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      await r.deleteSession(free.id);
      expect(await r.getActiveSession()).toBeUndefined();
      expect((await r.startSession('thu')).title).toBeNull();
    });

    it('saveSession maintains exerciseIds and updatedAt; subscribe fires', async () => {
      const r = await fresh();
      const events: ChangeEvent[] = [];
      const off = r.subscribe((e) => events.push(e));
      const s = await r.startSession(null);
      const edited = logSet(s, 'lateral-raise', 10, 10);
      const saved = await r.saveSession({ ...edited, exerciseIds: [] });
      expect(saved.exerciseIds).toEqual(['lateral-raise']);
      expect(saved.updatedAt >= s.updatedAt).toBe(true);
      expect(await r.getSession(s.id)).toEqual(saved);
      expect(events.map((e) => e.table)).toEqual(['sessions', 'sessions']);
      off();
      await r.deleteSession(s.id);
      expect(events).toHaveLength(2);
    });

    it('returns copies, not live references', async () => {
      const r = await fresh();
      const s = await r.startSession(null);
      s.note = 'mutated';
      expect((await r.getSession(s.id))?.note).toBe('');
    });

    it('finishSession drops undone sets and completes; listSessions newest first', async () => {
      const r = await fresh();
      const a = await r.startSession('mon', '2026-12-07');
      await r.saveSession(logSet(a, 'lateral-raise', 10, 10));
      const fin = await r.finishSession(a.id);
      expect(fin.status).toBe('completed');
      expect(fin.finishedAt).not.toBeNull();
      expect(fin.entries.find((e) => e.exerciseId === 'lateral-raise')!.sets).toHaveLength(1);
      expect(fin.entries.find((e) => e.exerciseId === 'cable-row'))
        .toBeUndefined();
      expect(await r.getActiveSession()).toBeUndefined();
      const b = await r.startSession(null, '2026-12-09');
      await r.finishSession(b.id);
      const c = await r.startSession(null, '2026-12-08'); // in progress: not listed
      expect((await r.listSessions()).map((s) => s.id)).toEqual([b.id, a.id]);
      expect(await r.listSessions({ limit: 1, offset: 1 })).toHaveLength(1);
      expect((await r.listSessions({ limit: 1, offset: 1 }))[0].id).toBe(a.id);
      await expectRepoError(r.finishSession('nope'), 'NOT_FOUND');
      await r.deleteSession(c.id);
    });

    it('deleteSession soft-deletes and hides everywhere', async () => {
      const r = await fresh();
      const s = await r.startSession(null, '2026-12-07');
      await r.saveSession(logSet(s, 'lateral-raise', 10, 10));
      await r.finishSession(s.id);
      expect(await r.getExerciseHistory('lateral-raise')).toHaveLength(1);
      await r.deleteSession(s.id);
      expect(await r.getSession(s.id)).toBeUndefined();
      expect(await r.listSessions()).toHaveLength(0);
      expect(await r.getExerciseHistory('lateral-raise')).toHaveLength(0);
      expect(await r.getLastPerformance('lateral-raise')).toBeUndefined();
      await r.deleteSession(s.id); // idempotent
      await r.deleteSession('nope');
      const exp = await r.exportAll();
      expect(exp.data.sessions.find((x) => x.id === s.id)?.deletedAt).not.toBeNull(); // tombstone kept
    });

    it('lateral raise on mon and fri shares one history; last performance + exclusion', async () => {
      const r = await fresh();
      const mon = await r.startSession('mon', '2026-12-07');
      await r.saveSession(logSet(mon, 'lateral-raise', 10, 10));
      await r.finishSession(mon.id);
      const fri = await r.startSession('fri', '2026-12-11');
      const friEdited = logSet(fri, 'lateral-raise', 12.5, 8);
      await r.saveSession(friEdited);
      await r.finishSession(fri.id);
      const hist = await r.getExerciseHistory('lateral-raise');
      expect(hist.map((p) => p.date)).toEqual(['2026-12-07', '2026-12-11']);
      expect(hist[1]).toMatchObject({ topWeightKg: 12.5, volumeKg: 100 });
      expect((await r.getLastPerformance('lateral-raise'))?.sessionId).toBe(fri.id);
      expect((await r.getLastPerformance('lateral-raise', { excludeSessionId: fri.id }))?.sessionId).toBe(mon.id);
      const many = await r.getLastPerformances(['lateral-raise', 'cable-row'], { excludeSessionId: fri.id });
      expect(many['lateral-raise']?.sets).toEqual([{ weightKg: 10, reps: 10 }]);
      expect(many['cable-row']).toBeUndefined();
      expect('cable-row' in many).toBe(true);
    });

    it('getExerciseSummaries', async () => {
      const r = await fresh();
      const s = await r.startSession(null, '2026-12-07');
      await r.saveSession(logSet(s, 'lateral-raise', 10, 10));
      await r.finishSession(s.id);
      const sums = await r.getExerciseSummaries();
      expect(sums).toHaveLength(SEED_COUNT);
      expect(sums[0]).toMatchObject({ lastDate: '2026-12-07', sessionCount: 1 });
      expect(sums[0].exercise.id).toBe('lateral-raise');
      expect(sums[0].records.maxWeight?.value).toBe(10);
      expect(sums[1].lastDate).toBeNull();
    });

    it('program: save validates, persists, resets to seed', async () => {
      const r = await fresh();
      const wed = await r.getProgramDay('wed');
      const events: ChangeEvent[] = [];
      r.subscribe((e) => events.push(e));
      const edited = addProgramItem(wed, 'lateral-raise');
      const saved = await r.saveProgramDay(edited);
      expect(saved.items).toHaveLength(7);
      expect(saved.updatedAt >= wed.updatedAt).toBe(true);
      expect((await r.getProgramDay('wed')).items).toHaveLength(7);
      await expectRepoError(
        r.saveProgramDay({ ...wed, items: [{ ...wed.items[0], targetSets: 0 }] }), 'VALIDATION',
      );
      expect((await r.getProgramDay('wed')).items).toHaveLength(7);
      await r.resetProgramToSeed();
      expect((await r.getProgramDay('wed')).items).toHaveLength(6);
      expect(events.map((e) => e.table)).toEqual(['programDays', 'all']);
    });

    it('session snapshots are unaffected by later program edits and swaps do not leak', async () => {
      const r = await fresh();
      const s = await r.startSession('wed', '2026-12-09');
      const wed = await r.getProgramDay('wed');
      await r.saveProgramDay({ ...wed, items: [] });
      expect((await r.getSession(s.id))!.entries).toHaveLength(6);
    });

    it('settings: defaults, language round-trip, validation', async () => {
      const r = await fresh();
      const s = await r.getSettings();
      expect(s).toMatchObject({ language: 'tr', weightIncrementKg: 2.5, lastExportAt: null, installHintDismissedAt: null });
      const events: ChangeEvent[] = [];
      r.subscribe((e) => events.push(e));
      expect((await r.updateSettings({ language: 'en', weightIncrementKg: 5 }))).toMatchObject({ language: 'en', weightIncrementKg: 5, seedVersion: 3 });
      expect((await r.getSettings()).language).toBe('en');
      await expectRepoError(r.updateSettings({ language: 'de' as never }), 'VALIDATION');
      expect((await r.getSettings()).language).toBe('en');
      expect(events.map((e) => e.table)).toEqual(['settings']);
    });

    it('exportAll → wipeAll → importAll round-trips; wipe keeps language only', async () => {
      const r = await fresh();
      await r.updateSettings({ language: 'en', weightIncrementKg: 5, lastExportAt: '2026-12-01T00:00:00.000Z' });
      const ex = await r.createExercise({ name: 'Zercher', muscleGroup: 'legs' });
      const s = await r.startSession('mon', '2026-12-07');
      await r.saveSession(logSet(logSet(s, ex.id, 100, 5), 'lateral-raise', 10, 10));
      await r.finishSession(s.id);
      const d = await r.startSession(null, '2026-12-08');
      await r.deleteSession(d.id);
      await r.saveProgramDay(addProgramItem(await r.getProgramDay('wed'), ex.id));

      const before = await r.exportAll();
      expect(before).toMatchObject({ app: 'overload', formatVersion: 1, dbSchemaVersion: 1 });
      expect(before.data.sessions).toHaveLength(2); // tombstone included
      const json = JSON.parse(JSON.stringify(before));

      const events: ChangeEvent[] = [];
      r.subscribe((e) => events.push(e));
      await r.wipeAll();
      expect(await r.listSessions()).toHaveLength(0);
      expect(await r.listExercises()).toHaveLength(SEED_COUNT);
      expect(await r.getSettings()).toMatchObject({ language: 'en', weightIncrementKg: 2.5, lastExportAt: null, seedVersion: 3 });
      expect((await r.getProgramDay('wed')).items).toHaveLength(6);

      const res = await r.importAll(json);
      expect(res).toEqual({ exercises: SEED_COUNT + 1, programDays: 7, sessions: 2 });
      const after = await r.exportAll();
      expect(after.data).toEqual(before.data);
      expect(events.map((e) => e.table)).toEqual(['all', 'all']);
      expect(await r.getExerciseHistory(ex.id)).toHaveLength(1);
    });

    it('import applies language, defaulting to tr', async () => {
      const r = await fresh();
      await r.updateSettings({ language: 'en' });
      const file = JSON.parse(JSON.stringify(await r.exportAll()));
      delete file.data.settings.language;
      await r.importAll(file);
      expect((await r.getSettings()).language).toBe('tr');
    });

    it('import recomputes exerciseIds', async () => {
      const r = await fresh();
      const s = await r.startSession(null, '2026-12-07');
      await r.saveSession(logSet(s, 'lateral-raise', 10, 10));
      await r.finishSession(s.id);
      const file = JSON.parse(JSON.stringify(await r.exportAll()));
      file.data.sessions[0].exerciseIds = [];
      await r.wipeAll();
      await r.importAll(file);
      expect(await r.getExerciseHistory('lateral-raise')).toHaveLength(1);
    });

    it('malformed import throws INVALID_BACKUP and leaves data untouched', async () => {
      const r = await fresh();
      const s = await r.startSession(null, '2026-12-07');
      await r.finishSession(s.id);
      const before = await r.exportAll();
      const bad = JSON.parse(JSON.stringify(before));
      bad.data.programDays.pop();
      await expectRepoError(r.importAll(bad), 'INVALID_BACKUP');
      await expectRepoError(r.importAll({ hello: 1 }), 'INVALID_BACKUP');
      await expectRepoError(r.importAll(null), 'INVALID_BACKUP');
      const after = await r.exportAll();
      expect(after.data).toEqual(before.data);
    });

    it('v1.1: alternativeIds validation and persistence', async () => {
      const r = await fresh();
      const up = await r.updateExercise('lateral-raise', { alternativeIds: ['shoulder-press-machine', 'hammer-curl'] });
      expect(up.alternativeIds).toEqual(['shoulder-press-machine', 'hammer-curl']);
      expect((await r.getExercise('lateral-raise'))?.alternativeIds).toEqual(['shoulder-press-machine', 'hammer-curl']);
      expect((await r.getExercise('hammer-curl'))?.alternativeIds).toBeUndefined();
      await expectRepoError(r.updateExercise('lateral-raise', { alternativeIds: ['lateral-raise'] }), 'VALIDATION', 'INVALID_ALTERNATIVES');
      await expectRepoError(r.updateExercise('lateral-raise', { alternativeIds: ['nope'] }), 'VALIDATION', 'INVALID_ALTERNATIVES');
      await expectRepoError(r.updateExercise('lateral-raise', { alternativeIds: ['hammer-curl', 'hammer-curl'] }), 'VALIDATION', 'INVALID_ALTERNATIVES');
      expect((await r.updateExercise('lateral-raise', { alternativeIds: [] })).alternativeIds).toEqual([]);
      await r.updateExercise('lateral-raise', { alternativeIds: ['hammer-curl'] });
      const file = JSON.parse(JSON.stringify(await r.exportAll()));
      await r.wipeAll();
      await r.importAll(file);
      expect((await r.getExercise('lateral-raise'))?.alternativeIds).toEqual(['hammer-curl']);
    });

    it('v1.1: restSeconds default, validation, wipe reset, import default', async () => {
      const r = await fresh();
      expect((await r.getSettings()).restSeconds).toBe(120);
      expect((await r.updateSettings({ restSeconds: 90 })).restSeconds).toBe(90);
      for (const bad of [15, 610, 100, 45.5, NaN, 601]) {
        await expectRepoError(r.updateSettings({ restSeconds: bad }), 'VALIDATION', 'INVALID_REST_SECONDS');
      }
      await r.updateSettings({ restSeconds: 30 });
      await r.updateSettings({ restSeconds: 600 });
      expect((await r.getSettings()).restSeconds).toBe(600);
      const file = JSON.parse(JSON.stringify(await r.exportAll()));
      await r.wipeAll();
      expect((await r.getSettings()).restSeconds).toBe(120);
      await r.importAll(file);
      expect((await r.getSettings()).restSeconds).toBe(600);
      delete file.data.settings.restSeconds;
      await r.importAll(file);
      expect((await r.getSettings()).restSeconds).toBe(120);
    });

    it('resetProgramToSeed re-creates removed seed exercises', async () => {
      const r = await fresh();
      const file = JSON.parse(JSON.stringify(await r.exportAll()));
      file.data.exercises = file.data.exercises.filter((e: { id: string }) => e.id !== 'hip-adduction');
      file.data.programDays.forEach((d: { items: { exerciseId: string }[] }) => {
        d.items = d.items.filter((i) => i.exerciseId !== 'hip-adduction');
      });
      await r.importAll(file);
      expect((await r.listExercises()).some((e) => e.id === 'hip-adduction')).toBe(false);
      await r.resetProgramToSeed();
      expect((await r.getExercise('hip-adduction'))?.name).toBe('Hip Adduction');
    });

    it('v1.3b: create/update validate family + equipment', async () => {
      const r = await fresh();
      const a = await r.createExercise({ name: 'Zercher', muscleGroup: 'legs', family: ' zercher ', equipment: 'barbell' });
      expect(a).toMatchObject({ family: 'zercher', equipment: 'barbell' });
      expect(await r.getExercise(a.id)).toEqual(a);
      const plain = await r.createExercise({ name: 'Dip', muscleGroup: 'triceps' });
      expect('family' in plain || 'equipment' in plain).toBe(false);
      await expectRepoError(r.createExercise({ name: 'X1', muscleGroup: 'legs', equipment: 'kettlebell' as never }), 'VALIDATION', 'INVALID_EQUIPMENT');
      await expectRepoError(r.createExercise({ name: 'X2', muscleGroup: 'legs', family: '  ' }), 'VALIDATION', 'INVALID_FAMILY');
      await expectRepoError(r.createExercise({ name: 'X3', muscleGroup: 'legs', family: 'f'.repeat(61) }), 'VALIDATION', 'INVALID_FAMILY');
      await expectRepoError(r.createExercise({ name: 'X4', muscleGroup: 'legs', family: 5 as never }), 'VALIDATION', 'INVALID_FAMILY');
      expect((await r.createExercise({ name: 'X5', muscleGroup: 'legs', family: 'f'.repeat(60) })).family).toHaveLength(60);
      // same name allowed only when both have different equipment
      const sq = await r.createExercise({ name: 'zercher', muscleGroup: 'legs', equipment: 'smith' });
      expect(sq.equipment).toBe('smith');
      await expectRepoError(r.createExercise({ name: 'Zercher', muscleGroup: 'legs', equipment: 'barbell' }), 'VALIDATION', 'NAME_DUPLICATE');
      await expectRepoError(r.createExercise({ name: 'Zercher', muscleGroup: 'legs' }), 'VALIDATION', 'NAME_DUPLICATE');
      await expectRepoError(r.createExercise({ name: 'Chest Press', muscleGroup: 'chest' }), 'VALIDATION', 'NAME_DUPLICATE');
      await expectRepoError(r.createExercise({ name: 'Chest Press', muscleGroup: 'chest', equipment: 'machine' }), 'VALIDATION', 'NAME_DUPLICATE');
      expect((await r.createExercise({ name: 'Chest Press', muscleGroup: 'chest', equipment: 'cable' })).equipment).toBe('cable');
      // update
      const up = await r.updateExercise(a.id, { equipment: 'dumbbell', family: 'legs-zercher' });
      expect(up).toMatchObject({ equipment: 'dumbbell', family: 'legs-zercher', name: 'Zercher' });
      await expectRepoError(r.updateExercise(a.id, { equipment: 'smith' }), 'VALIDATION', 'NAME_DUPLICATE');
      await expectRepoError(r.updateExercise(a.id, { equipment: 'x' as never }), 'VALIDATION', 'INVALID_EQUIPMENT');
      await expectRepoError(r.updateExercise(a.id, { family: '' }), 'VALIDATION', 'INVALID_FAMILY');
      expect(await r.getExercise(a.id)).toMatchObject({ equipment: 'dumbbell', family: 'legs-zercher' });
      await expectRepoError(r.updateExercise(a.id, { equipment: null }), 'VALIDATION', 'NAME_DUPLICATE');
      const cleared = await r.updateExercise(plain.id, { family: 'dip', equipment: 'machine' });
      expect(cleared).toMatchObject({ family: 'dip', equipment: 'machine' });
      const none = await r.updateExercise(plain.id, { family: null, equipment: null });
      expect('family' in none || 'equipment' in none).toBe(false);
      expect(await r.getExercise(plain.id)).toEqual(none);
    });

    it('v1.3b: saving a variant with its unchanged shared name works (rename dialog)', async () => {
      const r = await fresh();
      const e = await r.updateExercise('plate-loaded-chest-press', { name: 'Chest Press', muscleGroup: 'chest' });
      expect(e).toMatchObject({ name: 'Chest Press', family: 'chest-press', equipment: 'machine' });
      expect((await r.updateExercise('chest-press-barbell', { name: 'chest press ' })).name).toBe('chest press');
      expect((await r.updateExercise('lateral-raise', { alternativeIds: ['lateral-raise-cable'] })).alternativeIds).toEqual(['lateral-raise-cable']);
    });

    it('v1.3b: variants keep separate history; swap to a variant; backup round-trip keeps fields', async () => {
      const r = await fresh();
      const s = await r.startSession('mon', '2026-12-07');
      expect(s.entries[1].exerciseId).toBe('smith-low-incline-press');
      const swapped = swapEntryExercise(s, s.entries[1].id, 'incline-press-dumbbell');
      await r.saveSession(logSet(swapped, 'incline-press-dumbbell', 30, 8));
      await r.finishSession(s.id);
      expect(await r.getExerciseHistory('incline-press-dumbbell')).toHaveLength(1);
      expect(await r.getExerciseHistory('smith-low-incline-press')).toHaveLength(0);
      const custom = await r.createExercise({ name: 'Pullover', muscleGroup: 'back', equipment: 'cable' });
      const file = JSON.parse(JSON.stringify(await r.exportAll()));
      expect(file.data.exercises.find((e: { id: string }) => e.id === 'incline-press-dumbbell')).toMatchObject({ family: 'incline-press', equipment: 'dumbbell' });
      await r.wipeAll();
      await r.importAll(file);
      expect(await r.getExercise(custom.id)).toEqual(custom);
      expect(await r.getExercise('smith-low-incline-press')).toMatchObject({ family: 'incline-press', equipment: 'smith' });
      expect((await r.exportAll()).data.exercises).toEqual(file.data.exercises);
      const bad = structuredClone(file);
      bad.data.exercises[0].equipment = 'rope';
      await expectRepoError(r.importAll(bad), 'INVALID_BACKUP', 'BAD_EQUIPMENT');
    });

    it('v1.3b: resetProgramToSeed fills absent family/equipment without renaming', async () => {
      const r = await fresh();
      const file = JSON.parse(JSON.stringify(await r.exportAll()));
      const lr = file.data.exercises.find((e: { id: string }) => e.id === 'lateral-raise');
      delete lr.family;
      delete lr.equipment;
      lr.name = 'My Raise';
      await r.importAll(file);
      await r.resetProgramToSeed();
      expect(await r.getExercise('lateral-raise')).toMatchObject({ name: 'My Raise', family: 'lateral-raise', equipment: 'dumbbell' });
    });

    it('entries helper sanity: mkEntry/mkSet usable', () => {
      expect(mkEntry('a', [mkSet(1, 1)]).sets).toHaveLength(1);
    });
  });
}

runRepositoryContract('MemoryRepository', async () => new MemoryRepository());

describe('MemoryRepository specifics', () => {
  it('init emits all when seeding and not again', async () => {
    const r = new MemoryRepository();
    const events: ChangeEvent[] = [];
    r.subscribe((e) => events.push(e));
    await r.init();
    await r.init();
    expect(events).toEqual([{ table: 'all' }]);
  });
  it('a throwing listener does not break writes', async () => {
    const r = new MemoryRepository();
    await r.init();
    const orig = console.error;
    console.error = () => {};
    try {
      r.subscribe(() => {
        throw new Error('boom');
      });
      await expect(r.startSession(null)).resolves.toBeTruthy();
    } finally {
      console.error = orig;
    }
  });
});
