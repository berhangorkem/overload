import { describe, expect, it } from 'vitest';
import { SEED_VERSION, seedExercises, seedProgram } from './seed';

const NOW = '2026-01-01T00:00:00.000Z';

describe('seed', () => {
  it('has 19 exercises with unique ids', () => {
    const ex = seedExercises(NOW);
    expect(SEED_VERSION).toBe(1);
    expect(ex).toHaveLength(19);
    expect(new Set(ex.map((e) => e.id)).size).toBe(19);
    expect(ex.find((e) => e.id === 'leg-press-high-feet')?.name).toBe('Leg Press (üstten ayak yerleşimi)');
    expect(ex.every((e) => e.deletedAt === null && e.updatedAt === NOW)).toBe(true);
  });
  it('has 7 days in order with item counts', () => {
    const p = seedProgram(NOW);
    expect(p.map((d) => d.id)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
    expect(p.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(p.map((d) => d.items.length)).toEqual([7, 6, 5, 0, 7, 7, 0]);
  });
  it('rest days have empty titles', () => {
    const p = seedProgram(NOW);
    for (const k of [3, 6]) expect(p[k]).toMatchObject({ title: '', isRest: true });
    expect(p.filter((d) => d.isRest)).toHaveLength(2);
  });
  it('titles and sample items match spec', () => {
    const p = seedProgram(NOW);
    expect(p.map((d) => d.title)).toEqual([
      'Göğüs / Omuz / Triceps', 'Sırt / Biceps', 'Bacak / Karın', '', 'Omuz / Göğüs / Triceps',
      'Sırt / Biceps / Bacak / Karın', '',
    ]);
    expect(p[0].items[0]).toEqual({
      id: 'mon-1', exerciseId: 'plate-loaded-chest-press', targetSets: 2, repMin: 5, repMax: 6, intensity: 'RIR 1', note: '',
    });
    expect(p[2].items[4]).toMatchObject({ id: 'wed-5', exerciseId: 'cable-crunch', targetSets: 3, repMin: 10, repMax: 10, intensity: '' });
    expect(p[1].items[0].intensity).toBe('RIR 1-Failure');
    expect(p[5].items[6].id).toBe('sat-7');
  });
  it('program only references seeded exercises and has no stray strings', () => {
    const ids = new Set(seedExercises(NOW).map((e) => e.id));
    const p = seedProgram(NOW);
    for (const d of p) for (const it of d.items) {
      expect(ids.has(it.exerciseId)).toBe(true);
      expect(it.note).toBe('');
      expect(['', 'RIR 1', 'RIR 1-2', 'RIR 1-Failure', 'Failure']).toContain(it.intensity);
    }
  });
});
