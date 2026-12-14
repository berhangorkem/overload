import { describe, expect, it } from 'vitest';
import type { SessionEntry, SetLog } from '../../data/types';
import {
  elapsedMinutes,
  elapsedSeconds,
  entryState,
  firstOpenEntryId,
  formatClock,
  isStopwatchRestorable,
  lastBefore,
  neighbourAfterRemoval,
  formatTarget,
  hasUndoneSetsWithValues,
  nextPrefillSetId,
  placeholderFor,
  resolveSetValues,
  stepValue,
  weightForNewSet,
  placeholderForSet,
  setLabel,
  workingCounts,
  shouldBeepAlert,
  isRestAlert,
  REST_ALERT_SECONDS,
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
      '2 × 5–6',
    );
  });
  it('collapses equal reps', () => {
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

describe('-0 normalisation', () => {
  it('never yields -0', () => {
    expect(Object.is(stepValue(0, 1, -1, 0), 0)).toBe(true);
    expect(Object.is(stepValue(-0, 0, 1, 0), 0)).toBe(true);
  });
});

describe('entry state / navigation', () => {
  const e = (id: string, dones: boolean[]) =>
    ({ id, sets: dones.map((d, i) => set(`${id}${i}`, 1, 1, d)) }) as SessionEntry;
  it('entryState', () => {
    expect(entryState(e('a', [false, false]))).toBe('untouched');
    expect(entryState(e('a', [true, false]))).toBe('partial');
    expect(entryState(e('a', [true, true]))).toBe('done');
  });
  it('firstOpenEntryId', () => {
    expect(firstOpenEntryId([e('a', [true]), e('b', [false])])).toBe('b');
    expect(firstOpenEntryId([e('a', [true])])).toBe('a');
    expect(firstOpenEntryId([])).toBeNull();
  });
  it('neighbourAfterRemoval', () => {
    const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(neighbourAfterRemoval(list, 'b')).toBe('c');
    expect(neighbourAfterRemoval(list, 'c')).toBe('b');
    expect(neighbourAfterRemoval([{ id: 'a' }], 'a')).toBeNull();
  });
});

describe('lastBefore', () => {
  const pt = (sessionId: string, date: string, startedAt: string) =>
    ({ sessionId, date, startedAt, sets: [{ weightKg: 10, reps: 5 }], note: '' }) as never;
  const hist = [
    pt('s1', '2026-12-01', '2026-12-01T10:00:00Z'),
    pt('s2', '2026-12-05', '2026-12-05T10:00:00Z'),
    pt('s3', '2026-12-09', '2026-12-09T10:00:00Z'),
  ];
  it('only earlier sessions, newest of them', () => {
    expect(
      lastBefore(hist, { sessionId: 's2', date: '2026-12-05', startedAt: '2026-12-05T10:00:00Z' })
        ?.sessionId,
    ).toBe('s1');
    expect(
      lastBefore(hist, { sessionId: 'x', date: '2026-12-31', startedAt: '2026-12-31T10:00:00Z' })
        ?.sessionId,
    ).toBe('s3');
    expect(
      lastBefore(hist, { sessionId: 's1', date: '2026-12-01', startedAt: '2026-12-01T10:00:00Z' }),
    ).toBeUndefined();
  });
});

describe('rest stopwatch math', () => {
  it('elapsedSeconds floors and never goes negative', () => {
    expect(elapsedSeconds(0, 0)).toBe(0);
    expect(elapsedSeconds(0, 83_900)).toBe(83);
    expect(elapsedSeconds(10_000, 5_000)).toBe(0);
  });
  it('formatClock', () => {
    expect(formatClock(83)).toBe('1:23');
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(-3)).toBe('0:00');
    expect(formatClock(3605)).toBe('60:05');
  });
  it('isStopwatchRestorable', () => {
    expect(isStopwatchRestorable(1_000, 5_000)).toBe(true);
    expect(isStopwatchRestorable(NaN, 5_000)).toBe(false);
    expect(isStopwatchRestorable(100_000, 5_000)).toBe(false);
    expect(isStopwatchRestorable(0, 7 * 60 * 60 * 1000)).toBe(false);
  });
});

describe('resolveSetValues', () => {
  const ph = { weightKg: 82.5, reps: 6 };
  const empty = { weightKg: null, reps: null };
  it('typed drafts beat ghost placeholders', () => {
    expect(resolveSetValues({ weight: '102,5', reps: '12' }, empty, ph)).toEqual({
      weightKg: 102.5,
      reps: 12,
    });
  });
  it('falls back to committed value, then placeholder', () => {
    expect(resolveSetValues({ weight: '', reps: '' }, { weightKg: 90, reps: 8 }, ph)).toEqual({
      weightKg: 90,
      reps: 8,
    });
    expect(resolveSetValues({ weight: '', reps: '' }, empty, ph)).toEqual({ weightKg: 82.5, reps: 6 });
    expect(resolveSetValues({ weight: '', reps: '' }, empty, undefined)).toEqual({
      weightKg: null,
      reps: null,
    });
  });
  it('draft overrides a stale committed value; invalid draft is ignored', () => {
    expect(resolveSetValues({ weight: '100', reps: 'abc' }, { weightKg: 90, reps: 8 }, ph)).toEqual({
      weightKg: 100,
      reps: 8,
    });
    expect(resolveSetValues({ weight: '', reps: '0' }, empty, ph).reps).toBe(6);
  });
});

describe('warm-up helpers', () => {
  const wu = (id: string, w: number | null, r: number | null, done = false): SetLog => ({
    ...set(id, w, r, done),
    warmup: true,
  });
  const last = [
    { weightKg: 80, reps: 5 },
    { weightKg: 85, reps: 4 },
  ];
  it('labels warm-ups I and numbers working sets ignoring them', () => {
    const sets = [wu('a', 20, 10), wu('b', 40, 5), set('c', 80, 5), set('d', 80, 5)];
    expect(sets.map((_, i) => setLabel(sets, i))).toEqual(['I', 'I', '1', '2']);
  });
  it('warm-up ghosts only come from earlier warm-ups', () => {
    const sets = [wu('a', null, null), wu('b', 40, 5), wu('c', null, null), set('d', null, null)];
    expect(placeholderForSet(sets, 0, last)).toBeUndefined();
    expect(placeholderForSet(sets, 2, last)).toEqual({ weightKg: 40, reps: 5 });
  });
  it('working ghosts ignore warm-ups when indexing last session', () => {
    const sets = [wu('a', 20, 10), set('b', null, null), set('c', null, null)];
    expect(placeholderForSet(sets, 1, last)).toEqual(last[0]);
    expect(placeholderForSet(sets, 2, last)).toEqual(last[1]);
  });
  it('counts and state exclude warm-ups', () => {
    const sets = [wu('a', 20, 10, true), set('b', 80, 5, false)];
    expect(workingCounts(sets)).toEqual({ done: 0, total: 1 });
    expect(entryState({ sets })).toBe('untouched');
    expect(entryState({ sets: [wu('a', 20, 10, true), set('b', 80, 5, true)] })).toBe('done');
  });
  it('new set weight and prefill ignore warm-up weights', () => {
    expect(weightForNewSet([set('b', 80, 5), wu('a', 20, 10)])).toBe(80);
    expect(nextPrefillSetId([wu('a', 20, 10), set('b', null, null)], 'a')).toBeNull();
  });
});

describe('rest alert threshold', () => {
  const start = 1_000_000;
  const at = (sec: number) => start + sec * 1000;
  it('is 180 seconds', () => {
    expect(REST_ALERT_SECONDS).toBe(180);
    expect(isRestAlert(179)).toBe(false);
    expect(isRestAlert(180)).toBe(true);
  });
  it('beeps when just crossed while visible', () => {
    expect(shouldBeepAlert({ startAt: start, now: at(179.9), hidden: false, alreadyHandled: false })).toBe(false);
    expect(shouldBeepAlert({ startAt: start, now: at(180.3), hidden: false, alreadyHandled: false })).toBe(true);
  });
  it('is once only', () => {
    expect(shouldBeepAlert({ startAt: start, now: at(180.5), hidden: false, alreadyHandled: true })).toBe(false);
  });
  it('no beep if hidden at any point since start', () => {
    expect(
      shouldBeepAlert({ startAt: start, now: at(180.3), hidden: false, hiddenSinceStart: true, alreadyHandled: false }),
    ).toBe(false);
  });
  it('no beep when hidden or noticed late', () => {
    expect(shouldBeepAlert({ startAt: start, now: at(180.3), hidden: true, alreadyHandled: false })).toBe(false);
    expect(shouldBeepAlert({ startAt: start, now: at(240), hidden: false, alreadyHandled: false })).toBe(false);
  });
});
