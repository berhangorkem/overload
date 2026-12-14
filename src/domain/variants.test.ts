import { describe, expect, it } from 'vitest';
import { EQUIPMENT, EQUIPMENT_LABEL, equipmentRank, exerciseLabel, isEquipment, variantsOf } from './variants';
import { seedExercises } from '../data/seed';
import type { Exercise } from '../data/types';

const NOW = '2026-01-01T00:00:00.000Z';
const all = seedExercises(NOW);
const byId = (id: string, list: Exercise[] = all) => list.find((e) => e.id === id)!;
const mk = (id: string, extra: Partial<Exercise> = {}): Exercise => ({
  id, name: id, muscleGroup: 'other', createdAt: NOW, updatedAt: NOW, deletedAt: null, ...extra,
});

describe('EQUIPMENT_LABEL', () => {
  it('is English and in canonical order', () => {
    expect(EQUIPMENT).toEqual(['barbell', 'dumbbell', 'machine', 'smith', 'cable', 'bodyweight']);
    expect(EQUIPMENT_LABEL).toEqual({
      barbell: 'Barbell', dumbbell: 'Dumbbell', machine: 'Machine', smith: 'Smith', cable: 'Cable', bodyweight: 'Bodyweight',
    });
    expect(isEquipment('smith')).toBe(true);
    expect(isEquipment('Smith')).toBe(false);
    expect(isEquipment(undefined)).toBe(false);
    expect(equipmentRank(undefined)).toBe(6);
    expect(equipmentRank('bodyweight')).toBe(5);
  });
});

describe('variantsOf', () => {
  it('returns the family ordered by EQUIPMENT order', () => {
    expect(variantsOf(byId('smith-low-incline-press'), all).map((e) => e.id)).toEqual([
      'incline-press-barbell', 'incline-press-dumbbell', 'incline-press-machine', 'smith-low-incline-press',
    ]);
    expect(variantsOf(byId('plate-loaded-chest-press'), all).map((e) => e.equipment)).toEqual([
      'barbell', 'dumbbell', 'machine', 'smith',
    ]);
    expect(variantsOf(byId('lateral-raise'), all).map((e) => e.id)).toEqual([
      'lateral-raise', 'lateral-raise-machine', 'lateral-raise-cable',
    ]);
  });
  it('same-equipment ties sort by name; any member gives the same list', () => {
    const a = mk('a', { name: 'Zed', family: 'fam', equipment: 'machine' });
    const b = mk('b', { name: 'Alpha', family: 'fam', equipment: 'machine' });
    const c = mk('c', { name: 'Mid', family: 'fam', equipment: 'bodyweight' });
    const list = [a, b, c];
    expect(variantsOf(a, list).map((e) => e.id)).toEqual(['b', 'a', 'c']);
    expect(variantsOf(c, list).map((e) => e.id)).toEqual(['b', 'a', 'c']);
  });
  it('leg-press-high-feet is its own family; bodyweight sorts last', () => {
    expect(variantsOf(byId('leg-press-high-feet'), all).map((e) => e.id)).toEqual(['leg-press-high-feet']);
    expect(variantsOf(byId('leg-press'), all).map((e) => e.id)).toEqual(['leg-press']);
    expect(variantsOf(byId('dips-machine'), all).map((e) => e.id)).toEqual(['dips-machine', 'dips-bodyweight']);
  });
  it('excludes deleted siblings but always includes ex itself', () => {
    const list = all.map((e) => (e.id === 'incline-press-dumbbell' ? { ...e, deletedAt: NOW } : e));
    expect(variantsOf(byId('smith-low-incline-press', list), list).map((e) => e.id)).toEqual([
      'incline-press-barbell', 'incline-press-machine', 'smith-low-incline-press',
    ]);
    const self = { ...byId('cable-crunch'), deletedAt: NOW };
    expect(variantsOf(self, all.filter((e) => e.id !== 'cable-crunch'))).toEqual([self]);
  });
  it('[ex] when no family; ex not in list still included once', () => {
    const custom = mk('u1', { equipment: 'cable' });
    expect(variantsOf(custom, [...all, custom])).toEqual([custom]);
    const fam = mk('u2', { family: 'cable-row', equipment: 'machine' });
    expect(variantsOf(fam, all).map((e) => e.id)).toEqual(['u2', 'cable-row']);
  });
  it('single-member family', () => {
    expect(variantsOf(byId('cable-crunch'), all).map((e) => e.id)).toEqual(['cable-crunch']);
  });
});

describe('exerciseLabel', () => {
  it('adds equipment only when the family has ≥ 2 live variants', () => {
    expect(exerciseLabel(byId('smith-low-incline-press'), all)).toEqual({ name: 'Incline Press', equipment: 'Smith' });
    expect(exerciseLabel(byId('chest-press-dumbbell'), all)).toEqual({ name: 'Chest Press', equipment: 'Dumbbell' });
    expect(exerciseLabel(byId('cable-crunch'), all)).toEqual({ name: 'Cable Crunch', equipment: null });
    expect(exerciseLabel(byId('lat-pulldown'), all)).toEqual({ name: 'Lat Pulldown', equipment: 'Cable' });
  });
  it('null once siblings are deleted', () => {
    const list = all.map((e) => (e.id === 'lat-pulldown-machine' ? { ...e, deletedAt: NOW } : e));
    expect(exerciseLabel(byId('lat-pulldown', list), list).equipment).toBeNull();
  });
  it('leg press rows are distinguishable without a suffix', () => {
    expect(exerciseLabel(byId('leg-press'), all).equipment).toBeNull();
    expect(exerciseLabel(byId('leg-press-high-feet'), all).equipment).toBeNull();
    expect(exerciseLabel(byId('push-up-bodyweight'), all)).toEqual({ name: 'Push-up', equipment: null });
    expect(exerciseLabel(byId('pull-up-bodyweight'), all)).toEqual({ name: 'Pull-up', equipment: 'Bodyweight' });
  });
  it('shows equipment when another live exercise has the same normalized name, even without a family', () => {
    const r1 = mk('r1', { name: 'Row', equipment: 'cable' });
    const r2 = mk('r2', { name: 'ROW ', equipment: 'machine' });
    expect(exerciseLabel(r1, [...all, r1, r2]).equipment).toBe('Cable');
    expect(exerciseLabel(r1, [...all, r1, { ...r2, deletedAt: NOW }]).equipment).toBeNull();
    expect(exerciseLabel(r2, [...all, r1, r2]).equipment).toBe('Machine');
    const userSquat = mk('u-sq', { name: 'Squat' });
    const list = [...all, userSquat];
    expect(exerciseLabel(userSquat, list)).toEqual({ name: 'Squat', equipment: null }); // no equipment → no suffix
    const face = byId('face-pull-cable');
    expect(exerciseLabel(face, [...all, mk('u-fp', { name: 'face pull' })]).equipment).toBe('Cable');
    expect(exerciseLabel(face, all).equipment).toBeNull();
  });
  it('keeps a user-renamed name; null for no family or no equipment', () => {
    const renamed = { ...byId('smith-low-incline-press'), name: 'Smith Incline' };
    expect(exerciseLabel(renamed, all)).toEqual({ name: 'Smith Incline', equipment: 'Smith' });
    expect(exerciseLabel(mk('u', { equipment: 'cable' }), all).equipment).toBeNull();
    const noEq = mk('v', { family: 'chest-press' });
    expect(exerciseLabel(noEq, all)).toEqual({ name: 'v', equipment: null });
  });
});
