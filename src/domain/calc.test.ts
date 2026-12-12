import { describe, expect, it } from 'vitest';
import {
  computeRecords, doneSets, entryMetrics, epley1RM, findNewRecords, metricsForSets,
  progressionHint, roundToStep, sessionStats,
} from './calc';
import { mkEntry, mkPoint, mkSession, mkSet } from '../test/factories';

describe('epley1RM', () => {
  it('handles edge cases', () => {
    expect(epley1RM(100, 1)).toBe(100);
    expect(epley1RM(100, 10)).toBeCloseTo(133.333, 2);
    expect(epley1RM(0, 5)).toBe(0);
    expect(epley1RM(80, 0)).toBe(0);
  });
});

describe('doneSets / metrics', () => {
  it('filters undone, null and zero-rep sets', () => {
    const sets = [mkSet(80, 6), mkSet(80, 6, false), mkSet(null, 5), mkSet(80, null), mkSet(80, 0)];
    expect(doneSets(sets)).toEqual([{ weightKg: 80, reps: 6 }]);
  });
  it('empty is zeros', () => {
    expect(metricsForSets([])).toEqual({
      setCount: 0, totalReps: 0, topWeightKg: 0, topWeightReps: 0, bestE1RM: 0, volumeKg: 0,
    });
  });
  it('mixed sets, ties broken by reps', () => {
    const m = metricsForSets([
      { weightKg: 80, reps: 6 }, { weightKg: 82.5, reps: 4 }, { weightKg: 82.5, reps: 5 },
      { weightKg: 82.5, reps: 3 },
    ]);
    expect(m.setCount).toBe(4);
    expect(m.totalReps).toBe(18);
    expect(m.topWeightKg).toBe(82.5);
    expect(m.topWeightReps).toBe(5);
    expect(m.volumeKg).toBe(480 + 82.5 * 12);
    expect(m.bestE1RM).toBeCloseTo(82.5 * (1 + 5 / 30), 5);
  });
  it('tie found before the larger weight does not leak', () => {
    expect(metricsForSets([{ weightKg: 50, reps: 12 }, { weightKg: 60, reps: 3 }]).topWeightReps).toBe(3);
  });
});

describe('entryMetrics / sessionStats', () => {
  it('only counts done sets', () => {
    const s = mkSession('2026-01-01', [
      mkEntry('a', [mkSet(100, 5), mkSet(100, 5, false)]),
      mkEntry('b', [mkSet(null, null, false)]),
    ]);
    expect(entryMetrics(s.entries[0]).volumeKg).toBe(500);
    expect(sessionStats(s)).toEqual({ exerciseCount: 1, setCount: 1, volumeKg: 500, durationMin: 60 });
  });
  it('durationMin null when not finished', () => {
    expect(sessionStats(mkSession('2026-01-01', [], { finishedAt: null })).durationMin).toBeNull();
  });
  it('durationMin null on invalid dates', () => {
    expect(sessionStats(mkSession('2026-01-01', [], { finishedAt: 'x' })).durationMin).toBeNull();
  });
});

describe('progressionHint', () => {
  const s = (w: number, r: number) => ({ weightKg: w, reps: r });
  it('increases when all sets hit repMax', () => {
    expect(progressionHint([s(10, 10), s(10, 10), s(10, 11)], 3, 10, 2.5)).toEqual({
      kind: 'increase', currentKg: 10, suggestedKg: 12.5,
    });
  });
  it('null when a set is below repMax', () => {
    expect(progressionHint([s(10, 10), s(10, 9), s(10, 10)], 3, 10, 2.5)).toBeNull();
  });
  it('null with fewer sets than target or empty', () => {
    expect(progressionHint([s(10, 10), s(10, 10)], 3, 10, 2.5)).toBeNull();
    expect(progressionHint([], 3, 10, 2.5)).toBeNull();
  });
  it('works with repMin = repMax', () => {
    expect(progressionHint([s(40, 10), s(40, 10), s(40, 10)], 3, 10, 2.5)?.suggestedKg).toBe(42.5);
  });
  it('uses max weight', () => {
    expect(progressionHint([s(10, 10), s(12.5, 10)], 2, 10, 2.5)).toMatchObject({
      currentKg: 12.5, suggestedKg: 15,
    });
  });
});

describe('records', () => {
  it('empty gives {}', () => {
    expect(computeRecords('x', [])).toEqual({});
    expect(computeRecords('x', [mkPoint('2026-01-01', [])])).toEqual({});
  });
  it('computes the three kinds, ties keep earliest', () => {
    const history = [
      mkPoint('2026-01-01', [{ weightKg: 80, reps: 6 }, { weightKg: 80, reps: 8 }]),
      mkPoint('2026-01-08', [{ weightKg: 80, reps: 8 }, { weightKg: 70, reps: 12 }]),
    ];
    const r = computeRecords('x', history);
    expect(r.maxWeight).toMatchObject({ value: 80, reps: 8, date: '2026-01-01' });
    expect(r.maxE1RM).toMatchObject({ date: '2026-01-01', weightKg: 80, reps: 8 });
    // volume: 1st = 1120, 2nd = 640 + 840 = 1480
    expect(r.maxVolume).toMatchObject({ value: 1480, date: '2026-01-08', weightKg: 80, reps: 20 });
  });
  it('maxWeight tie prefers more reps', () => {
    const r = computeRecords('x', [
      mkPoint('2026-01-01', [{ weightKg: 80, reps: 5 }]),
      mkPoint('2026-01-08', [{ weightKg: 80, reps: 7 }]),
    ]);
    expect(r.maxWeight).toMatchObject({ date: '2026-01-08', reps: 7 });
  });
  it('is order independent (sorts by date)', () => {
    const a = mkPoint('2026-01-01', [{ weightKg: 80, reps: 5 }]);
    const b = mkPoint('2026-01-08', [{ weightKg: 80, reps: 5 }]);
    expect(computeRecords('x', [b, a]).maxWeight?.date).toBe('2026-01-01');
  });
  it('findNewRecords: strict greater, none without previous', () => {
    const prev = computeRecords('x', [mkPoint('2026-01-01', [{ weightKg: 80, reps: 5 }])]);
    expect(findNewRecords(prev, mkPoint('2026-01-08', [{ weightKg: 80, reps: 5 }]))).toEqual([]);
    const fresh = findNewRecords(prev, mkPoint('2026-01-08', [{ weightKg: 85, reps: 5 }]));
    expect(fresh.map((r) => r.kind).sort()).toEqual(['maxE1RM', 'maxVolume', 'maxWeight']);
    expect(fresh[0].exerciseId).toBe('x');
    expect(findNewRecords({}, mkPoint('2026-01-08', [{ weightKg: 85, reps: 5 }]))).toEqual([]);
  });
});

describe('roundToStep', () => {
  it('rounds to nearest multiple', () => {
    expect(roundToStep(81, 2.5)).toBe(80);
    expect(roundToStep(81.5, 2.5)).toBe(82.5);
    expect(roundToStep(10.3333, 1.25)).toBe(10);
    expect(roundToStep(7.123, 0)).toBe(7.12);
  });
});
