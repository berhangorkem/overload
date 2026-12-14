import { describe, expect, it } from 'vitest';
import type { Exercise } from './types';
import {
  SEED_VERSION, effectiveSeedVersion, seedExercises, seedProgram, seedUpgradeRows, upgradeSeedExercises,
} from './seed';

const NOW = '2026-01-01T00:00:00.000Z';

describe('seed v1.1', () => {
  it('uses short display names with unchanged ids', () => {
    const name = (id: string) => seedExercises(NOW).find((e) => e.id === id)?.name;
    expect(name('plate-loaded-chest-press')).toBe('Chest Press');
    expect(name('smith-low-incline-press')).toBe('Incline Press');
    expect(name('plate-loaded-wide-grip-row')).toBe('Wide Grip Row');
    expect(name('shoulder-press-machine')).toBe('Shoulder Press');
    expect(name('chest-fly-machine')).toBe('Chest Fly');
    expect(name('cable-rear-delt-fly')).toBe('Rear Delt Fly');
    expect(name('overhead-rope-extension')).toBe('Overhead Extension');
    expect(name('dumbbell-curl')).toBe('Preacher Curl');
    expect(name('incline-dumbbell-curl')).toBe('Incline Dumbbell Curl');
    const tue = seedProgram(NOW)[1].items.map((i) => i.exerciseId);
    expect(tue.indexOf('incline-dumbbell-curl')).toBeLessThan(tue.indexOf('dumbbell-curl'));
    expect(name('leg-press-high-feet')).toBe('Leg Press (üstten ayak yerleşimi)');
    expect(seedExercises(NOW).find((e) => e.id === 'hip-adduction')).toMatchObject({ name: 'Hip Adduction', muscleGroup: 'legs' });
    expect(name('hip-abduction')).toBe('Hip Abduction');
  });
  it('wednesday order', () => {
    const wed = seedProgram(NOW)[2];
    expect(wed.items.map((i) => [i.exerciseId, i.targetSets, i.repMin, i.repMax])).toEqual([
      ['leg-press', 2, 6, 8], ['leg-extension', 2, 8, 10], ['lying-leg-curl', 3, 8, 10],
      ['hip-adduction', 2, 10, 12], ['hip-abduction', 2, 10, 12], ['cable-crunch', 3, 10, 10],
    ]);
  });
});

describe('seed', () => {
  it('has 21 v1 + 23 v2 + 62 v3 exercises with unique ids', () => {
    const ex = seedExercises(NOW);
    expect(SEED_VERSION).toBe(3);
    expect(ex).toHaveLength(106);
    expect(new Set(ex.map((e) => e.id)).size).toBe(106);
    expect(ex.find((e) => e.id === 'leg-press-high-feet')?.name).toBe('Leg Press (üstten ayak yerleşimi)');
    expect(ex.every((e) => e.deletedAt === null && e.updatedAt === NOW)).toBe(true);
  });
  it('has 7 days in order with item counts', () => {
    const p = seedProgram(NOW);
    expect(p.map((d) => d.id)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
    expect(p.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(p.map((d) => d.items.length)).toEqual([7, 6, 6, 0, 7, 7, 0]);
  });
  it('rest days have empty titles', () => {
    const p = seedProgram(NOW);
    for (const k of [3, 6]) expect(p[k]).toMatchObject({ title: '', isRest: true });
    expect(p.filter((d) => d.isRest)).toHaveLength(2);
  });
  it('titles and sample items match spec', () => {
    const p = seedProgram(NOW);
    expect(p.map((d) => d.title)).toEqual([
      'Göğüs / Omuz / Triceps', 'Sırt / Biceps', 'Bacak / Karın', '', 'Omuz / Göğüs / Triceps',
      'Sırt / Biceps / Bacak / Karın', '',
    ]);
    expect(p[0].items[0]).toEqual({
      id: 'mon-1', exerciseId: 'plate-loaded-chest-press', targetSets: 2, repMin: 5, repMax: 6, intensity: '', note: '',
    });
    expect(p[2].items[5]).toMatchObject({ id: 'wed-6', exerciseId: 'cable-crunch', targetSets: 3, repMin: 10, repMax: 10, intensity: '' });
    expect(p[1].items[0].intensity).toBe('');
    expect(p[0].items[0].exerciseId).toBe('plate-loaded-chest-press');
    expect(p[5].items[6].id).toBe('sat-7');
  });
  it('program only references seeded exercises and has no stray strings', () => {
    const ids = new Set(seedExercises(NOW).map((e) => e.id));
    const p = seedProgram(NOW);
    for (const d of p) for (const it of d.items) {
      expect(ids.has(it.exerciseId)).toBe(true);
      expect(it.note).toBe('');
      expect(it.intensity).toBe('');
    }
  });
});

describe('seed v2 (§12.2)', () => {
  const ex = seedExercises(NOW);
  const get = (id: string) => ex.find((e) => e.id === id);
  it('v1 rows keep id/name/group and gain family/equipment per the table', () => {
    const table: [string, string, string][] = [
      ['plate-loaded-chest-press', 'chest-press', 'machine'], ['smith-low-incline-press', 'incline-press', 'smith'],
      ['chest-fly-machine', 'chest-fly', 'machine'], ['shoulder-press-machine', 'shoulder-press', 'machine'],
      ['lateral-raise', 'lateral-raise', 'dumbbell'], ['cable-rear-delt-fly', 'rear-delt-fly', 'cable'],
      ['triceps-pushdown', 'triceps-pushdown', 'cable'], ['overhead-rope-extension', 'overhead-extension', 'cable'],
      ['lat-pulldown', 'lat-pulldown', 'cable'], ['plate-loaded-wide-grip-row', 'wide-grip-row', 'machine'],
      ['cable-row', 'cable-row', 'cable'], ['incline-dumbbell-curl', 'incline-curl', 'dumbbell'],
      ['dumbbell-curl', 'preacher-curl', 'dumbbell'], ['hammer-curl', 'hammer-curl', 'dumbbell'],
      ['leg-press', 'leg-press', 'machine'], ['leg-press-high-feet', 'leg-press-high-feet', 'machine'],
      ['leg-extension', 'leg-extension', 'machine'], ['lying-leg-curl', 'lying-leg-curl', 'machine'],
      ['hip-adduction', 'hip-adduction', 'machine'], ['hip-abduction', 'hip-abduction', 'machine'],
      ['cable-crunch', 'cable-crunch', 'cable'],
    ];
    expect(table).toHaveLength(21);
    expect(ex.slice(0, 21).map((e) => e.id)).toEqual(table.map((t) => t[0]));
    for (const [id, family, equipment] of table) expect(get(id)).toMatchObject({ family, equipment });
  });
  it('adds the 23 variants with the family name and group', () => {
    const v = ex.slice(21, 44);
    expect(v.map((e) => e.id)).toEqual([
      'chest-press-barbell', 'chest-press-dumbbell', 'chest-press-smith',
      'incline-press-barbell', 'incline-press-dumbbell', 'incline-press-machine',
      'chest-fly-cable', 'chest-fly-dumbbell',
      'shoulder-press-barbell', 'shoulder-press-dumbbell', 'shoulder-press-smith',
      'lateral-raise-cable', 'lateral-raise-machine',
      'rear-delt-fly-machine', 'rear-delt-fly-dumbbell',
      'overhead-extension-dumbbell', 'lat-pulldown-machine', 'wide-grip-row-barbell',
      'preacher-curl-barbell', 'preacher-curl-machine', 'hammer-curl-cable',
      'hip-adduction-cable', 'hip-abduction-cable',
    ]);
    for (const e of v) {
      expect(e.id).toBe(`${e.family}-${e.equipment}`);
      const v1 = ex.slice(0, 21).find((x) => x.family === e.family)!;
      expect(e.name).toBe(v1.name);
      expect(e.muscleGroup).toBe(v1.muscleGroup);
      expect(e).toMatchObject({ createdAt: NOW, updatedAt: NOW, deletedAt: null });
    }
    expect(get('preacher-curl-barbell')?.name).toBe('Preacher Curl');
  });
  it('no two seed exercises share name + equipment', () => {
    const keys = ex.map((e) => `${e.name.toLowerCase()}|${e.equipment}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('seed v3 (§13.2)', () => {
  const ex = seedExercises(NOW);
  const v3 = ex.slice(44);
  it('adds 33 families / 62 rows with id = family-equipment', () => {
    expect(v3).toHaveLength(62);
    expect(new Set(v3.map((e) => e.family)).size).toBe(33);
    for (const e of v3) expect(e.id).toBe(`${e.family}-${e.equipment}`);
    expect(ex.find((e) => e.id === 'push-up-bodyweight')).toMatchObject({ name: 'Push-up', muscleGroup: 'chest', equipment: 'bodyweight' });
    expect(ex.find((e) => e.id === 'biceps-curl-machine')).toMatchObject({ name: 'Biceps Curl', muscleGroup: 'biceps' });
    expect(ex.find((e) => e.id === 'shrug-smith')).toMatchObject({ name: 'Shrug', muscleGroup: 'back' });
    expect(ex.find((e) => e.id === 'ab-wheel-bodyweight')).toMatchObject({ name: 'Ab Wheel', muscleGroup: 'abs' });
    const perGroup = (g: string) => v3.filter((e) => e.muscleGroup === g).length;
    expect([perGroup('chest'), perGroup('shoulders'), perGroup('back'), perGroup('biceps'), perGroup('triceps'), perGroup('legs'), perGroup('abs')])
      .toEqual([7, 6, 15, 5, 6, 19, 4]);
  });
  it('none of the new exercises is in the program', () => {
    const used = new Set(seedProgram(NOW).flatMap((d) => d.items.map((i) => i.exerciseId)));
    for (const e of ex.slice(21)) expect(used.has(e.id)).toBe(false);
  });
});

describe('seedUpgradeRows', () => {
  const v1 = (): Exercise[] =>
    seedExercises(NOW).slice(0, 21).map((e) => {
      const { family: _f, equipment: _e, ...rest } = e;
      return rest;
    });
  it('v1 → 3: fills absent fields only, keeps every other field, adds v2 + v3 rows', () => {
    const before = v1();
    before[4] = { ...before[4], name: 'Lateral Raise DB', alternativeIds: ['hammer-curl'], updatedAt: '2026-02-01T00:00:00.000Z' };
    before[10] = { ...before[10], deletedAt: '2026-02-02T00:00:00.000Z' };
    before[0] = { ...before[0], family: 'my-family' };
    const user: Exercise = { id: 'u-1', name: 'Squat', muscleGroup: 'legs', createdAt: NOW, updatedAt: NOW, deletedAt: null };
    const tomb: Exercise = { ...seedExercises(NOW)[21], name: 'Old', deletedAt: NOW };
    delete tomb.family;
    const snapshot = structuredClone([...before, user, tomb]);
    const rows = seedUpgradeRows([...before, user, tomb], 1, '2026-12-14T00:00:00.000Z');
    expect([...before, user, tomb]).toEqual(snapshot); // input not mutated
    const byId = new Map(rows.map((r) => [r.id, r]));
    expect(byId.has('u-1')).toBe(false);
    expect(byId.get('lateral-raise')).toEqual({ ...before[4], family: 'lateral-raise', equipment: 'dumbbell' });
    expect(byId.get('cable-row')).toEqual({ ...before[10], family: 'cable-row', equipment: 'cable' });
    expect(byId.get('plate-loaded-chest-press')).toEqual({ ...before[0], family: 'my-family', equipment: 'machine' });
    expect(byId.get('leg-press-high-feet')?.family).toBe('leg-press-high-feet');
    // existing (deleted) variant id: fields filled, NOT resurrected, name kept
    expect(byId.get('chest-press-barbell')).toEqual({ ...tomb, family: 'chest-press' });
    expect(byId.get('squat-barbell')).toMatchObject({ name: 'Squat', equipment: 'barbell' }); // seed bypasses name rule
    expect(rows).toHaveLength(21 + 85);
    expect(rows.filter((r) => r.createdAt === '2026-12-14T00:00:00.000Z')).toHaveLength(84);
    // idempotent
    const merged = new Map([...before, user, tomb].map((e) => [e.id, e]));
    for (const r of rows) merged.set(r.id, r);
    expect(seedUpgradeRows([...merged.values()], 1, NOW)).toEqual([]);
    expect(seedUpgradeRows([...merged.values()], 2, NOW)).toEqual([]);
  });
  it('v2 → 3: adds only v3 rows; fixes leg-press-high-feet only when its family is exactly leg-press', () => {
    const v2 = seedExercises(NOW).slice(0, 44).map((e) => (e.id === 'leg-press-high-feet' ? { ...e, family: 'leg-press' } : e));
    v2.splice(30, 1); // a v2 variant missing entirely is not re-created from v2
    const rows = seedUpgradeRows(v2, 2, NOW);
    expect(rows[0]).toEqual({ ...v2.find((e) => e.id === 'leg-press-high-feet'), family: 'leg-press-high-feet' });
    expect(rows.slice(1).map((r) => r.id)).toEqual(seedExercises(NOW).slice(44).map((e) => e.id));
    const custom = v2.map((e) => (e.id === 'leg-press-high-feet' ? { ...e, family: 'my-press' } : e));
    expect(seedUpgradeRows(custom, 2, NOW).some((r) => r.id === 'leg-press-high-feet')).toBe(false);
    const other = v2.map((e) => (e.id === 'leg-press' ? { ...e, family: 'leg-press' } : e));
    expect(seedUpgradeRows(other, 2, NOW).some((r) => r.id === 'leg-press')).toBe(false);
  });
  it('does not re-create missing v1 seed rows; no-op from current/newer/0', () => {
    const rows = seedUpgradeRows(v1().filter((e) => e.id !== 'hip-adduction'), 1, NOW);
    expect(rows.some((r) => r.id === 'hip-adduction')).toBe(false);
    expect(seedUpgradeRows(v1(), 3, NOW)).toEqual([]);
    expect(seedUpgradeRows(v1(), 4, NOW)).toEqual([]);
    expect(seedUpgradeRows(v1(), 0, NOW)).toEqual([]);
  });
  it('upgradeSeedExercises treats seedVersion 0 with exercises as 1', () => {
    expect(effectiveSeedVersion(0, 5)).toBe(1);
    expect(effectiveSeedVersion(0, 0)).toBe(0);
    expect(effectiveSeedVersion(2, 5)).toBe(2);
    expect(upgradeSeedExercises([], 0, NOW)).toBeNull();
    expect(upgradeSeedExercises(v1(), 3, NOW)).toBeNull();
    const up = upgradeSeedExercises(v1(), 0, NOW)!;
    expect(up.seedVersion).toBe(3);
    expect(up.rows).toEqual(seedUpgradeRows(v1(), 1, NOW));
  });
});
