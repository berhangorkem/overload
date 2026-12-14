import { describe, expect, it } from 'vitest';
import type { ExerciseHistoryPoint, ExerciseSummary, ProgramDay } from '../../data';
import {
  daySectionKey, groupByDays, groupFamilies, variantLabel, groupByMuscle, isSectionOpen, lastTopAndTrend, parseOpenSet, serializeOpenSet, toggleOpen,
} from './progressGroups';

const pt = (w: number, date: string, setCount = 1) =>
  ({ topWeightKg: w, topWeightReps: 5, date, setCount }) as ExerciseHistoryPoint;
const sum = (id: string, group: string, count = 1) =>
  ({ exercise: { id, name: id, muscleGroup: group }, sessionCount: count, lastDate: null, records: {} }) as unknown as ExerciseSummary;
const day = (id: string, weekday: number, ids: string[], isRest = false) =>
  ({ id, weekday, isRest, title: '', items: ids.map((e, i) => ({ id: `${id}-${i}`, exerciseId: e })) }) as unknown as ProgramDay;

describe('lastTopAndTrend', () => {
  it('null without data', () => expect(lastTopAndTrend([])).toBeNull());
  it('no trend for a single session', () => expect(lastTopAndTrend([pt(80, 'a')])?.trend).toBeNull());
  it('up / same / down', () => {
    expect(lastTopAndTrend([pt(80, 'a'), pt(82.5, 'b')])?.trend).toBe('up');
    expect(lastTopAndTrend([pt(80, 'a'), pt(80, 'b')])?.trend).toBe('same');
    expect(lastTopAndTrend([pt(80, 'a'), pt(75, 'b')])?.trend).toBe('down');
  });
});

describe('groupByDays', () => {
  const summaries = [sum('a', 'chest'), sum('b', 'back'), sum('c', 'legs'), sum('d', 'abs', 0)];
  const program = [day('tue', 2, ['b', 'a']), day('mon', 1, ['a']), day('thu', 4, ['c'], true)];
  it('orders days by weekday, keeps program order, repeats shared exercises', () => {
    const g = groupByDays(program, summaries);
    expect(g.map((s) => s.day?.id ?? 'other')).toEqual(['mon', 'tue', 'other']);
    expect(g[1].items.map((s) => s.exercise.id)).toEqual(['b', 'a']);
  });
  it('other holds only exercises with history outside the program', () => {
    const g = groupByDays(program, summaries);
    expect(g[2].items.map((s) => s.exercise.id)).toEqual(['c']);
  });
});

describe('groupByMuscle', () => {
  it('fixed order, alphabetical, no empty sections', () => {
    const g = groupByMuscle([sum('z', 'back'), sum('a', 'back'), sum('m', 'chest')]);
    expect(g.map((s) => s.group)).toEqual(['chest', 'back']);
    expect(g[1].items.map((s) => s.exercise.id)).toEqual(['a', 'z']);
  });
});

describe('groupByMuscle variants', () => {
  const v = (id: string, name: string, equipment?: string) =>
    ({ exercise: { id, name, muscleGroup: 'chest', equipment }, sessionCount: 1, lastDate: null, records: {} }) as unknown as ExerciseSummary;
  it('sorts by name then equipment order', () => {
    const g = groupByMuscle([
      v('cable', 'Fly', 'cable'), v('smith', 'Fly', 'smith'), v('mach', 'Fly', 'machine'),
      v('db', 'Fly', 'dumbbell'), v('bb', 'Fly', 'barbell'), v('a', 'Bench'), v('none', 'Fly'),
    ]);
    expect(g[0].items.map((s) => s.exercise.id)).toEqual(['a', 'none', 'bb', 'db', 'mach', 'smith', 'cable']);
  });
});

describe('groupFamilies', () => {
  const v = (id: string, name: string, family?: string, equipment?: string, lastDate: string | null = null, count = 0) =>
    ({ exercise: { id, name, family, equipment, muscleGroup: 'chest' }, sessionCount: count, lastDate, records: {} }) as unknown as ExerciseSummary;
  const rows = groupFamilies([
    v('c', 'Fly', 'fly', 'cable'), v('d', 'Fly', 'fly', 'dumbbell', '2026-01-02', 2), v('b', 'Fly', 'fly', 'barbell', '2026-01-01', 1),
    v('x', 'Curl'), v('m', 'Fly', 'fly', 'machine'),
  ]);
  it('one row per family, sorted by name', () => {
    expect(rows.map((r) => r.key)).toEqual(['ex:x', 'fam:fly']);
  });
  it('lead is the most recently performed variant', () => {
    expect(rows[1].lead.exercise.id).toBe('d');
  });
  it('variants: logged first, then equipment order', () => {
    expect(rows[1].items.map((s) => s.exercise.id)).toEqual(['b', 'd', 'm', 'c']);
  });
  it('lead falls back to the first item when nothing is logged', () => {
    const r = groupFamilies([v('c', 'Fly', 'fly', 'cable'), v('b', 'Fly', 'fly', 'barbell')]);
    expect(r[0].lead.exercise.id).toBe('b');
  });
});

describe('equipment order', () => {
  it('none first, bodyweight last', () => {
    const mk = (id: string, equipment?: string) =>
      ({ exercise: { id, name: 'X', muscleGroup: 'abs', equipment }, sessionCount: 1, lastDate: null, records: {} }) as unknown as ExerciseSummary;
    const g = groupByMuscle([mk('bw', 'bodyweight'), mk('cable', 'cable'), mk('none'), mk('bb', 'barbell')]);
    expect(g[0].items.map((s) => s.exercise.id)).toEqual(['none', 'bb', 'cable', 'bw']);
  });
});

describe('family titles and variant labels', () => {
  const v = (id: string, name: string, equipment: string) =>
    ({ exercise: { id, name, family: 'press', equipment, muscleGroup: 'chest' }, sessionCount: 0, lastDate: null, records: {} }) as unknown as ExerciseSummary;
  const all = [v('a', 'Chest Press', 'machine'), v('b', 'Chest Press Wide', 'smith'), v('c', 'Chest Press', 'cable'), v('d', 'Chest Press', 'cable')];
  const [row] = groupFamilies(all);
  it('title is the shortest variant name', () => expect(row.title).toBe('Chest Press'));
  it('equipment only when name matches and equipment is unique', () => {
    expect(variantLabel(row, all[0], 'Machine')).toEqual({ name: null, equipment: 'Machine' });
  });
  it('adds name when it differs or equipment repeats', () => {
    expect(variantLabel(row, all[1], 'Smith')).toEqual({ name: 'Chest Press Wide', equipment: 'Smith' });
    expect(variantLabel(row, all[2], 'Cable')).toEqual({ name: 'Chest Press', equipment: 'Cable' });
  });
  it('stays a multi family when search narrows it to one item', () => {
    const [r] = groupFamilies([all[1]], all);
    expect(r.items).toHaveLength(1);
    expect(r.multi).toBe(true);
  });
  it('single variant is not multi', () => expect(groupFamilies([all[0]])[0].multi).toBe(false));
});

describe('accordion open set', () => {
  it('parses tolerant of junk', () => {
    expect([...parseOpenSet(null)]).toEqual([]);
    expect([...parseOpenSet('nope')]).toEqual([]);
    expect([...parseOpenSet('{"a":1}')]).toEqual([]);
    expect([...parseOpenSet('["a",1,"b"]')]).toEqual(['a', 'b']);
  });
  it('round-trips and toggles without mutating', () => {
    const a = new Set(['chest']);
    const b = toggleOpen(a, 'back');
    expect([...a]).toEqual(['chest']);
    expect([...b].sort()).toEqual(['back', 'chest']);
    expect([...toggleOpen(b, 'chest')]).toEqual(['back']);
    expect([...parseOpenSet(serializeOpenSet(b))].sort()).toEqual(['back', 'chest']);
  });
  it('search forces open, collapsed otherwise by default', () => {
    expect(isSectionOpen('x', new Set(), false)).toBe(false);
    expect(isSectionOpen('x', new Set(['x']), false)).toBe(true);
    expect(isSectionOpen('x', new Set(), true)).toBe(true);
  });
  it('day section keys', () => {
    expect(daySectionKey({ day: null, items: [] })).toBe('other');
    expect(daySectionKey({ day: day('mon', 1, []), items: [] })).toBe('mon');
  });
});
