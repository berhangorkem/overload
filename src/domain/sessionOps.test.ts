import { describe, expect, it } from 'vitest';
import {
  addEntry, addSet, buildSessionFromDay, finalizeSession, moveEntry, newSet, removeEntry,
  removeSet, setEntryNote, swapEntryExercise, updateSet,
} from './sessionOps';
import { seedProgram } from '../data/seed';
import { deepFreeze, mkEntry, mkSession, mkSet } from '../test/factories';

const NOW = '2026-12-12T10:00:00.000Z';
const base = () => {
  const e1 = mkEntry('a', [mkSet(null, null, false), mkSet(50, 5, true)], { targetSets: 2 });
  const e2 = mkEntry('b', [], { targetSets: 2 });
  return deepFreeze(mkSession('2026-12-12', [e1, e2], { status: 'in_progress', finishedAt: null }));
};

describe('sessionOps', () => {
  it('newSet defaults', () => {
    expect(newSet()).toMatchObject({ weightKg: null, reps: null, done: false, doneAt: null });
    expect(newSet({ weightKg: 5 }).weightKg).toBe(5);
  });

  it('addSet / removeSet are immutable', () => {
    const s = base();
    const s2 = addSet(s, s.entries[0].id, { weightKg: 60 });
    expect(s2.entries[0].sets).toHaveLength(3);
    expect(s2.entries[0].sets[2].weightKg).toBe(60);
    expect(s.entries[0].sets).toHaveLength(2);
    const s3 = removeSet(s2, s.entries[0].id, s.entries[0].sets[0].id);
    expect(s3.entries[0].sets).toHaveLength(2);
  });

  it('updateSet sets and clears doneAt', () => {
    const s = base();
    const e = s.entries[0];
    const s2 = updateSet(s, e.id, e.sets[0].id, { weightKg: 20, reps: 10, done: true });
    expect(s2.entries[0].sets[0].done).toBe(true);
    expect(s2.entries[0].sets[0].doneAt).not.toBeNull();
    const s3 = updateSet(s2, e.id, e.sets[0].id, { done: false });
    expect(s3.entries[0].sets[0].doneAt).toBeNull();
    // already-done set keeps its doneAt when edited
    const keep = updateSet(s, e.id, e.sets[1].id, { reps: 6 });
    expect(keep.entries[0].sets[1].doneAt).toBe(e.sets[1].doneAt);
  });

  it('addEntry defaults and overrides', () => {
    const s = base();
    const s2 = addEntry(s, { id: 'c' });
    const e = s2.entries[2];
    expect(e).toMatchObject({
      exerciseId: 'c', source: 'added', programItemId: null, targetSets: 3, repMin: 8, repMax: 12, intensity: '',
    });
    expect(e.sets).toHaveLength(3);
    expect(addEntry(s, { id: 'c' }, { targetSets: 1, intensity: 'RIR 1' }).entries[2]).toMatchObject({
      targetSets: 1, intensity: 'RIR 1',
    });
  });

  it('swap keeps first original and resets sets/note', () => {
    const s = base();
    const withNote = setEntryNote(s, s.entries[0].id, 'hi');
    expect(withNote.entries[0].note).toBe('hi');
    const s2 = swapEntryExercise(withNote, s.entries[0].id, 'x');
    expect(s2.entries[0]).toMatchObject({ exerciseId: 'x', source: 'swap', originalExerciseId: 'a', note: '' });
    expect(s2.entries[0].sets).toHaveLength(2);
    expect(s2.entries[0].sets.every((x) => !x.done && x.weightKg === null)).toBe(true);
    const s3 = swapEntryExercise(s2, s.entries[0].id, 'y');
    expect(s3.entries[0]).toMatchObject({ exerciseId: 'y', originalExerciseId: 'a' });
  });

  it('removeEntry / moveEntry', () => {
    const s = base();
    expect(removeEntry(s, s.entries[0].id).entries).toHaveLength(1);
    const moved = moveEntry(s, s.entries[0].id, 1);
    expect(moved.entries.map((e) => e.exerciseId)).toEqual(['b', 'a']);
    expect(moveEntry(s, s.entries[0].id, -1).entries.map((e) => e.exerciseId)).toEqual(['a', 'b']);
    expect(moveEntry(s, s.entries[1].id, 1).entries.map((e) => e.exerciseId)).toEqual(['a', 'b']);
    expect(moveEntry(s, 'nope', 1)).toBe(s);
  });

  it('finalizeSession drops undone sets, keeps empty entries', () => {
    const f = finalizeSession(base(), NOW);
    expect(f.status).toBe('completed');
    expect(f.finishedAt).toBe(NOW);
    expect(f.entries).toHaveLength(2);
    expect(f.entries[0].sets).toHaveLength(1);
    expect(f.entries[1].sets).toHaveLength(0);
    expect(finalizeSession({ ...base(), finishedAt: 'earlier' }, NOW).finishedAt).toBe('earlier');
  });

  it('buildSessionFromDay snapshots the day', () => {
    const mon = seedProgram(NOW)[0];
    const s = buildSessionFromDay(mon, '2026-12-14', NOW);
    expect(s).toMatchObject({
      dayKey: 'mon', title: 'Göğüs / Omuz / Triceps', status: 'in_progress', date: '2026-12-14',
      startedAt: NOW, finishedAt: null,
    });
    expect(s.entries).toHaveLength(7);
    expect(s.entries[0]).toMatchObject({
      programItemId: 'mon-1', exerciseId: 'plate-loaded-chest-press', source: 'program',
      targetSets: 2, repMin: 5, repMax: 6, intensity: 'RIR 1',
    });
    expect(s.entries[0].sets).toHaveLength(2);
    expect(s.exerciseIds).toContain('lateral-raise');
  });

  it('null day / untitled day', () => {
    const free = buildSessionFromDay(null, '2026-12-12', NOW);
    expect(free).toMatchObject({ dayKey: null, title: null, entries: [], exerciseIds: [] });
    const thu = seedProgram(NOW)[3];
    expect(buildSessionFromDay(thu, '2026-12-12', NOW)).toMatchObject({ dayKey: 'thu', title: null });
  });
});
