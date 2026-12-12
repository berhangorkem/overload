import { describe, expect, it } from 'vitest';
import { SEED_VERSION, seedExercises, seedProgram } from './seed';

const NOW = '2026-01-01T00:00:00.000Z';

describe('seed v1.1', () => {
  it('uses short display names with unchanged ids', () => {
    const name = (id: string) => seedExercises(NOW).find((e) => e.id === id)?.name;
    expect(name('plate-loaded-chest-press')).toBe('Chest Press');
    expect(name('smith-low-incline-press')).toBe('Incline Press');
    expect(name('plate-loaded-wide-grip-row')).toBe('Wide Grip Row');
    expect(name('shoulder-press-machine')).toBe('Shoulder Press');
    expect(name('chest-fly-machine')).toBe('Chest Fly');
    expect(name('cable-rear-delt-fly')).toBe('Rear Delt Fly');
    expect(name('overhead-rope-extension')).toBe('Overhead Extension');
    expect(name('dumbbell-curl')).toBe('Preacher Curl');
    expect(name('incline-dumbbell-curl')).toBe('Incline Dumbbell Curl');
    const tue = seedProgram(NOW)[1].items.map((i) => i.exerciseId);
    expect(tue.indexOf('incline-dumbbell-curl')).toBeLessThan(tue.indexOf('dumbbell-curl'));
    expect(name('leg-press-high-feet')).toBe('Leg Press (üstten ayak yerleşimi)');
    expect(seedExercises(NOW).find((e) => e.id === 'hip-adduction')).toMatchObject({ name: 'Hip Adduction', muscleGroup: 'legs' });
    expect(name('hip-abduction')).toBe('Hip Abduction');
  });
  it('wednesday order', () => {
    const wed = seedProgram(NOW)[2];
    expect(wed.items.map((i) => [i.exerciseId, i.targetSets, i.repMin, i.repMax])).toEqual([
      ['leg-press', 2, 6, 8], ['leg-extension', 2, 8, 10], ['lying-leg-curl', 3, 8, 10],
      ['hip-adduction', 2, 10, 12], ['hip-abduction', 2, 10, 12], ['cable-crunch', 3, 10, 10],
    ]);
  });
});

describe('seed', () => {
  it('has 21 exercises with unique ids', () => {
    const ex = seedExercises(NOW);
    expect(SEED_VERSION).toBe(1);
    expect(ex).toHaveLength(21);
    expect(new Set(ex.map((e) => e.id)).size).toBe(21);
    expect(ex.find((e) => e.id === 'leg-press-high-feet')?.name).toBe('Leg Press (üstten ayak yerleşimi)');
    expect(ex.every((e) => e.deletedAt === null && e.updatedAt === NOW)).toBe(true);
  });
  it('has 7 days in order with item counts', () => {
    const p = seedProgram(NOW);
    expect(p.map((d) => d.id)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
    expect(p.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(p.map((d) => d.items.length)).toEqual([7, 6, 6, 0, 7, 7, 0]);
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
      id: 'mon-1', exerciseId: 'plate-loaded-chest-press', targetSets: 2, repMin: 5, repMax: 6, intensity: '', note: '',
    });
    expect(p[2].items[5]).toMatchObject({ id: 'wed-6', exerciseId: 'cable-crunch', targetSets: 3, repMin: 10, repMax: 10, intensity: '' });
    expect(p[1].items[0].intensity).toBe('');
    expect(p[0].items[0].exerciseId).toBe('plate-loaded-chest-press');
    expect(p[5].items[6].id).toBe('sat-7');
  });
  it('program only references seeded exercises and has no stray strings', () => {
    const ids = new Set(seedExercises(NOW).map((e) => e.id));
    const p = seedProgram(NOW);
    for (const d of p) for (const it of d.items) {
      expect(ids.has(it.exerciseId)).toBe(true);
      expect(it.note).toBe('');
      expect(it.intensity).toBe('');
    }
  });
});
