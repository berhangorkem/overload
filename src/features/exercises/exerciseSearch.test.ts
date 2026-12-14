import { describe, expect, it } from 'vitest';
import { normalizeForSearch } from '../../domain/format';
import type { Exercise } from '../../data';
import { buildPickerRows, exerciseSearchText, takenEquipmentForName, matchesExerciseQuery, type PickerRow } from './exerciseSearch';

describe('exerciseSearch', () => {
  const ex = { name: 'Incline Press', equipment: 'dumbbell' as const };
  it('matches name and equipment label', () => {
    expect(matchesExerciseQuery(ex, normalizeForSearch('incline'))).toBe(true);
    expect(matchesExerciseQuery(ex, normalizeForSearch('dumbbell'))).toBe(true);
    expect(matchesExerciseQuery(ex, normalizeForSearch('press dumb'))).toBe(true);
    expect(matchesExerciseQuery(ex, normalizeForSearch('smith'))).toBe(false);
  });
  it('empty query matches everything; no equipment is name only', () => {
    expect(matchesExerciseQuery({ name: 'Plank' }, '')).toBe(true);
    expect(exerciseSearchText({ name: 'Plank' })).toBe('Plank');
    expect(matchesExerciseQuery({ name: 'Plank' }, 'barbell')).toBe(false);
  });
});

describe('buildPickerRows', () => {
  const mk = (id: string, name: string, family?: string, equipment?: 'barbell' | 'dumbbell' | 'smith'): Exercise =>
    ({ id, name, muscleGroup: 'chest', family, equipment, deletedAt: null }) as unknown as Exercise;
  const all = [
    mk('p-s', 'Incline Press', 'ip', 'smith'),
    mk('p-b', 'Incline Press', 'ip', 'barbell'),
    mk('plank', 'Plank'),
    mk('solo', 'Solo Fam', 'solo', 'cable' as never),
  ];
  it('groups families, keeps singles plain, orders variants by equipment', () => {
    const rows = buildPickerRows(all, new Set(), '');
    expect(rows.map((r) => r.kind)).toEqual(['family', 'single', 'single']);
    const fam = rows[0] as Extract<PickerRow, { kind: 'family' }>;
    expect(fam.variants.map((v) => v.exercise.id)).toEqual(['p-b', 'p-s']);
    expect(fam.autoExpand).toBe(false);
  });
  it('equipment search expands family with only matching variants', () => {
    const rows = buildPickerRows(all, new Set(), 'smith');
    const fam = rows[0] as Extract<PickerRow, { kind: 'family' }>;
    expect(rows).toHaveLength(1);
    expect(fam.autoExpand).toBe(true);
    expect(fam.variants.map((v) => v.exercise.id)).toEqual(['p-s']);
  });
  it('excluded variants are disabled; fully excluded family and excluded singles are hidden', () => {
    const rows = buildPickerRows(all, new Set(['p-b', 'plank']), '');
    const fam = rows[0] as Extract<PickerRow, { kind: 'family' }>;
    expect(fam.variants.map((v) => v.disabled)).toEqual([true, false]);
    expect(rows.some((r) => r.kind === 'single' && r.exercise.id === 'plank')).toBe(false);
    // family stays visible (all disabled) so the user sees why
    const fully = buildPickerRows(all, new Set(['p-b', 'p-s']), '')[0] as Extract<PickerRow, { kind: 'family' }>;
    expect(fully.variants.every((v) => v.disabled)).toBe(true);
  });
});

describe('picker naming and taken equipment', () => {
  const mk = (id: string, name: string, family: string, equipment?: 'barbell' | 'dumbbell'): Exercise =>
    ({ id, name, muscleGroup: 'chest', family, equipment, deletedAt: null }) as unknown as Exercise;
  it('family name is the shortest variant name; showName only when it differs or equipment is not unique', () => {
    const all = [
      mk('a', 'Row (wide grip)', 'row', 'barbell'),
      mk('b', 'Row', 'row', 'dumbbell'),
      mk('c', 'Row', 'row', 'dumbbell'),
    ];
    const fam = buildPickerRows(all, new Set(), '')[0] as Extract<PickerRow, { kind: 'family' }>;
    expect(fam.name).toBe('Row');
    expect(fam.variants.map((v) => v.showName)).toEqual([true, true, true]);
    const ok = buildPickerRows([mk('x', 'Row', 'r', 'barbell'), mk('y', 'Row', 'r', 'dumbbell')], new Set(), '')[0] as Extract<PickerRow, { kind: 'family' }>;
    expect(ok.variants.map((v) => v.showName)).toEqual([false, false]);
  });
  it('takenEquipmentForName follows the server rule', () => {
    const withEq = takenEquipmentForName([mk('a', 'Row', 'row', 'barbell')], ' row ');
    expect(withEq.has('barbell')).toBe(true);
    expect(withEq.has(null)).toBe(true);
    expect(withEq.has('dumbbell')).toBe(false);
    const none = takenEquipmentForName([{ ...mk('b', 'Row', 'row'), equipment: undefined } as Exercise], 'row');
    expect(none.has(null) && none.has('dumbbell') && none.has('cable')).toBe(true);
    expect(takenEquipmentForName([], 'row').size).toBe(0);
  });
});
