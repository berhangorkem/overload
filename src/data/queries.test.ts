import { describe, expect, it } from 'vitest';
import {
  compareSessionsDesc, historyFrom, lastPerformanceFrom, summariesFrom,
} from './queries';
import { seedExercises } from './seed';
import { mkEntry, mkSession, mkSet } from '../test/factories';

const A = 'lateral-raise';

describe('lastPerformanceFrom', () => {
  it('returns newest completed session with done sets', () => {
    const old = mkSession('2026-01-01', [mkEntry(A, [mkSet(10, 10)])]);
    const newer = mkSession('2026-01-08', [mkEntry(A, [mkSet(12, 8), mkSet(12, 7)], { note: 'felt good' })]);
    const r = lastPerformanceFrom([old, newer], A);
    expect(r).toEqual({
      sessionId: newer.id, date: '2026-01-08',
      sets: [{ weightKg: 12, reps: 8 }, { weightKg: 12, reps: 7 }], note: 'felt good',
    });
  });
  it('excludes in-progress, deleted and excluded sessions', () => {
    const base = mkSession('2026-01-01', [mkEntry(A, [mkSet(10, 10)])]);
    const prog = mkSession('2026-01-09', [mkEntry(A, [mkSet(99, 9)])], { status: 'in_progress' });
    const del = mkSession('2026-01-10', [mkEntry(A, [mkSet(98, 9)])], { deletedAt: '2026-01-11T00:00:00Z' });
    const ex = mkSession('2026-01-11', [mkEntry(A, [mkSet(97, 9)])]);
    expect(lastPerformanceFrom([base, prog, del, ex], A, { excludeSessionId: ex.id })?.sessionId).toBe(base.id);
    expect(lastPerformanceFrom([prog, del], A)).toBeUndefined();
  });
  it('skips sessions with only undone sets', () => {
    const real = mkSession('2026-01-01', [mkEntry(A, [mkSet(10, 10)])]);
    const undone = mkSession('2026-01-08', [mkEntry(A, [mkSet(50, 5, false), mkSet(null, null)])]);
    expect(lastPerformanceFrom([real, undone], A)?.sessionId).toBe(real.id);
  });
  it('merges an exercise appearing twice in one session', () => {
    const s = mkSession('2026-01-01', [
      mkEntry(A, [mkSet(10, 10)], { note: 'a' }), mkEntry('x', [mkSet(1, 1)]),
      mkEntry(A, [mkSet(12, 8)], { note: 'b' }),
    ]);
    expect(lastPerformanceFrom([s], A)).toMatchObject({
      sets: [{ weightKg: 10, reps: 10 }, { weightKg: 12, reps: 8 }], note: 'a · b',
    });
  });
  it('breaks date ties by startedAt', () => {
    const a = mkSession('2026-01-01', [mkEntry(A, [mkSet(10, 10)])], { startedAt: '2026-01-01T08:00:00Z' });
    const b = mkSession('2026-01-01', [mkEntry(A, [mkSet(20, 10)])], { startedAt: '2026-01-01T18:00:00Z' });
    expect(lastPerformanceFrom([a, b], A)?.sessionId).toBe(b.id);
    expect(compareSessionsDesc(a, a)).toBe(0);
  });
});

describe('historyFrom', () => {
  it('is ascending, one point per session, merged', () => {
    const s2 = mkSession('2026-02-01', [mkEntry(A, [mkSet(12, 10)]), mkEntry(A, [mkSet(12, 9)])]);
    const s1 = mkSession('2026-01-01', [mkEntry(A, [mkSet(10, 10)])]);
    const other = mkSession('2026-01-15', [mkEntry('x', [mkSet(1, 1)])]);
    const h = historyFrom([s2, other, s1], A);
    expect(h.map((p) => p.date)).toEqual(['2026-01-01', '2026-02-01']);
    expect(h[1]).toMatchObject({ setCount: 2, totalReps: 19, volumeKg: 228, topWeightKg: 12, topWeightReps: 10 });
  });
});

describe('summariesFrom', () => {
  it('sorts lastDate desc, never-done last by name, ignores deleted exercises', () => {
    const ex = seedExercises('2026-01-01T00:00:00Z');
    ex[0] = { ...ex[0], deletedAt: '2026-01-02T00:00:00Z' };
    const sessions = [
      mkSession('2026-01-01', [mkEntry('lat-pulldown', [mkSet(50, 8)])]),
      mkSession('2026-01-08', [mkEntry('lateral-raise', [mkSet(10, 10)])]),
      mkSession('2026-01-09', [mkEntry('cable-row', [mkSet(10, 10)])], { deletedAt: 'x' }),
    ];
    const r = summariesFrom(ex, sessions);
    expect(r).toHaveLength(ex.length - 1);
    expect(r[0].exercise.id).toBe('lateral-raise');
    expect(r[0]).toMatchObject({ sessionCount: 1, lastDate: '2026-01-08' });
    expect(r[0].records.maxWeight?.value).toBe(10);
    expect(r[1].exercise.id).toBe('lat-pulldown');
    const rest = r.slice(2).map((s) => s.exercise.name);
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b, 'tr')));
    expect(r.every((s) => s.exercise.id !== ex[0].id)).toBe(true);
  });
  it('ties on lastDate sort by name', () => {
    const ex = seedExercises('2026-01-01T00:00:00Z');
    const s = mkSession('2026-01-08', [mkEntry('lateral-raise', [mkSet(1, 1)]), mkEntry('cable-row', [mkSet(1, 1)])]);
    expect(summariesFrom(ex, [s]).slice(0, 2).map((x) => x.exercise.id)).toEqual(['cable-row', 'lateral-raise']);
  });
});
