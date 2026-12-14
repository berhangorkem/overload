import { describe, expect, it } from 'vitest';
import {
  computeRecords, doneSets, entryMetrics, findNewRecords, sessionStats,
} from './calc';
import { addWarmupSet, removeSet } from './sessionOps';
import { historyFrom, lastPerformanceFrom, summariesFrom } from '../data/queries';
import { seedExercises } from '../data/seed';
import { deepFreeze, mkEntry, mkSession, mkSet, mkWarmup } from '../test/factories';

describe('warm-up sets are ignored by calculations', () => {
  const sets = [mkWarmup(20, 10), mkWarmup(40, 5), mkSet(60, 8), mkSet(60, 7)];

  it('doneSets / entryMetrics', () => {
    expect(doneSets(sets)).toEqual([{ weightKg: 60, reps: 8 }, { weightKg: 60, reps: 7 }]);
    const m = entryMetrics(mkEntry('a', sets));
    expect(m.setCount).toBe(2);
    expect(m.totalReps).toBe(15);
    expect(m.volumeKg).toBe(900);
    expect(m.topWeightKg).toBe(60);
  });

  it('warmup:false counts as a working set', () => {
    expect(doneSets([{ ...mkSet(50, 5), warmup: false }])).toHaveLength(1);
  });

  it('sessionStats ignores warm-ups; warm-up-only entry is not an exercise', () => {
    const s = mkSession('2026-01-01', [mkEntry('a', sets), mkEntry('b', [mkWarmup(20, 10)])]);
    const st = sessionStats(s);
    expect(st.setCount).toBe(2);
    expect(st.exerciseCount).toBe(1);
    expect(st.volumeKg).toBe(900);
  });

  it('queries: history, last performance, summaries, records', () => {
    const s = mkSession('2026-01-01', [mkEntry('a', [mkWarmup(100, 10), mkSet(60, 8)])]);
    const only = mkSession('2026-01-02', [mkEntry('a', [mkWarmup(100, 10)])]);
    const h = historyFrom([s, only], 'a');
    expect(h).toHaveLength(1);
    expect(h[0].sets).toEqual([{ weightKg: 60, reps: 8 }]);
    expect(lastPerformanceFrom([s, only], 'a')?.sessionId).toBe(s.id);
    expect(computeRecords('a', h).maxWeight?.value).toBe(60);
    const ex = seedExercises('2026-01-01')[0];
    const sm = summariesFrom([ex], [mkSession('2026-01-01', [mkEntry(ex.id, [mkWarmup(100, 10)])])]);
    expect(sm[0].sessionCount).toBe(0);
  });

  it('findNewRecords / progressionHint use only working sets via history', () => {
    const prev = computeRecords('a', historyFrom([mkSession('2026-01-01', [mkEntry('a', [mkSet(60, 8)])])], 'a'));
    const heavyWarm = historyFrom([mkSession('2026-01-02', [mkEntry('a', [mkWarmup(100, 10), mkSet(60, 8)])])], 'a');
    expect(findNewRecords(prev, heavyWarm[0])).toEqual([]);
  });
});

describe('addWarmupSet', () => {
  const mk = () => {
    const e = mkEntry('a', [mkWarmup(20, 10), mkWarmup(40, 5, false), mkSet(60, 8), mkSet(null, null, false)]);
    return { e, s: deepFreeze(mkSession('2026-01-01', [e], { status: 'in_progress' })) };
  };

  it('inserts after the last warm-up, prefilled from it, undone', () => {
    const { e, s } = mk();
    const r = addWarmupSet(s, e.id).entries[0].sets;
    expect(r).toHaveLength(5);
    expect(r[2]).toMatchObject({ warmup: true, weightKg: 40, reps: 5, done: false, doneAt: null });
    expect(r[3].warmup).toBeUndefined();
    expect(r[2].id).not.toBe(r[1].id);
  });

  it('with no warm-ups inserts empty at index 0, before working sets', () => {
    const e = mkEntry('a', [mkSet(60, 8), mkSet(60, 8)]);
    const s = mkSession('2026-01-01', [e]);
    const r = addWarmupSet(s, e.id).entries[0].sets;
    expect(r[0]).toMatchObject({ warmup: true, weightKg: null, reps: null, done: false });
    expect(r).toHaveLength(3);
  });

  it('other entries untouched; removal works', () => {
    const { e, s } = mk();
    const other = mkEntry('b', []);
    const s2 = { ...s, entries: [...s.entries, other] };
    const r = addWarmupSet(s2, e.id);
    expect(r.entries[1]).toBe(other);
    const id = r.entries[0].sets[2].id;
    expect(removeSet(r, e.id, id).entries[0].sets).toHaveLength(4);
  });
});
