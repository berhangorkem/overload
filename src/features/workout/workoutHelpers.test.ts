import { describe, expect, it } from 'vitest';
import type { SessionEntry, SetLog } from '../../data/types';
import {
  elapsedMinutes,
  formatTarget,
  hasUndoneSetsWithValues,
  nextPrefillSetId,
  placeholderFor,
  stepValue,
  weightForNewSet,
} from './workoutHelpers';

const set = (id: string, weightKg: number | null, reps: number | null, done = false): SetLog => ({
  id,
  weightKg,
  reps,
  done,
  doneAt: null,
});

describe('placeholderFor', () => {
  const last = [
    { weightKg: 80, reps: 6 },
    { weightKg: 80, reps: 5 },
  ];
  it('uses same index, then the last element', () => {
    expect(placeholderFor(last, 0)).toEqual(last[0]);
    expect(placeholderFor(last, 1)).toEqual(last[1]);
    expect(placeholderFor(last, 5)).toEqual(last[1]);
  });
  it('undefined without history', () => {
    expect(placeholderFor(undefined, 0)).toBeUndefined();
    expect(placeholderFor([], 0)).toBeUndefined();
  });
});

describe('formatTarget', () => {
  it('formats range and intensity', () => {
    expect(formatTarget({ targetSets: 2, repMin: 5, repMax: 6, intensity: 'RIR 1' })).toBe(
      '2 × 5–6 · RIR 1',
    );
  });
  it('collapses equal reps and omits empty intensity', () => {
    expect(formatTarget({ targetSets: 3, repMin: 10, repMax: 10, intensity: '' })).toBe('3 × 10');
  });
});

describe('set helpers', () => {
  it('weightForNewSet takes the last weight', () => {
    expect(weightForNewSet([set('a', 50, 5), set('b', null, null)])).toBe(50);
    expect(weightForNewSet([set('a', null, null)])).toBeNull();
  });
  it('nextPrefillSetId finds the next empty undone set', () => {
    const sets = [set('a', 50, 5, true), set('b', null, null), set('c', null, null)];
    expect(nextPrefillSetId(sets, 'a')).toBe('b');
    expect(nextPrefillSetId([set('a', 1, 1, true), set('b', 40, null)], 'a')).toBeNull();
    expect(nextPrefillSetId(sets, 'c')).toBeNull();
    expect(nextPrefillSetId(sets, 'zzz')).toBeNull();
  });
  it('hasUndoneSetsWithValues', () => {
    const entry = (sets: SetLog[]) => ({ sets }) as SessionEntry;
    expect(hasUndoneSetsWithValues([entry([set('a', null, null)])])).toBe(false);
    expect(hasUndoneSetsWithValues([entry([set('a', 10, null)])])).toBe(true);
    expect(hasUndoneSetsWithValues([entry([set('a', 10, 5, true)])])).toBe(false);
  });
});

describe('stepValue / elapsedMinutes', () => {
  it('steps and clamps', () => {
    expect(stepValue(80, 2.5, 1, 0)).toBe(82.5);
    expect(stepValue(1, 2.5, -1, 0)).toBe(0);
    expect(stepValue(1, 1, -1, 1)).toBe(1);
    expect(stepValue(0.1, 0.2, 1, 0)).toBe(0.3);
  });
  it('elapsed minutes', () => {
    const start = '2026-12-12T10:00:00.000Z';
    expect(elapsedMinutes(start, Date.parse('2026-12-12T10:05:59.000Z'))).toBe(5);
    expect(elapsedMinutes(start, Date.parse('2026-12-12T09:00:00.000Z'))).toBe(0);
  });
});
