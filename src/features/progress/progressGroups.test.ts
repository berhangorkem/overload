import { describe, expect, it } from 'vitest';
import type { ExerciseHistoryPoint, ExerciseSummary, ProgramDay } from '../../data';
import { groupByDays, groupByMuscle, lastTopAndTrend } from './progressGroups';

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
