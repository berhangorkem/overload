import { describe, expect, it } from 'vitest';
import {
  addProgramItem, moveProgramItem, removeProgramItem, updateProgramItem, validateProgramItem,
} from './programOps';
import { seedProgram } from '../data/seed';
import { translate } from '../i18n/translate';
import { deepFreeze } from '../test/factories';

const day = () => deepFreeze(seedProgram('2026-01-01T00:00:00.000Z')[2]); // wed, 5 items

describe('programOps', () => {
  it('addProgramItem uses defaults and appends', () => {
    const d = addProgramItem(day(), 'lateral-raise');
    const it = d.items[5];
    expect(it).toMatchObject({
      exerciseId: 'lateral-raise', targetSets: 2, repMin: 8, repMax: 10, intensity: '', note: '',
    });
    expect(it.id).toBeTruthy();
    expect(addProgramItem(day(), 'x', { targetSets: 4 }).items[5].targetSets).toBe(4);
  });
  it('update / remove', () => {
    const d = updateProgramItem(day(), 'wed-1', { repMin: 7, repMax: 9 });
    expect(d.items[0]).toMatchObject({ repMin: 7, repMax: 9, id: 'wed-1' });
    expect(removeProgramItem(day(), 'wed-1').items).toHaveLength(4);
  });
  it('move, no-op at edges', () => {
    const d = day();
    expect(moveProgramItem(d, 'wed-1', -1)).toBe(d);
    expect(moveProgramItem(d, 'wed-5', 1)).toBe(d);
    expect(moveProgramItem(d, 'wed-1', 1).items.map((i) => i.id).slice(0, 2)).toEqual(['wed-2', 'wed-1']);
  });
  it('validateProgramItem', () => {
    const ok = day().items[0];
    expect(validateProgramItem(ok)).toBeNull();
    const cases = [
      [{ targetSets: 0 }, 'domain.validation.targetSets'],
      [{ targetSets: 11 }, 'domain.validation.targetSets'],
      [{ targetSets: 1.5 }, 'domain.validation.targetSets'],
      [{ repMin: 0 }, 'domain.validation.repMin'],
      [{ repMin: 51 }, 'domain.validation.repMin'],
      [{ repMax: 51 }, 'domain.validation.repMax'],
      [{ repMin: 8, repMax: 6 }, 'domain.validation.repRange'],
    ] as const;
    for (const [patch, key] of cases) {
      const ref = validateProgramItem({ ...ok, ...patch });
      expect(ref?.key).toBe(key);
      for (const loc of ['tr', 'en'] as const) {
        const text = translate(loc, ref!.key, ref!.params);
        expect(text).not.toMatch(/\{\w+\}/);
        expect(text.length).toBeGreaterThan(5);
      }
    }
    expect(validateProgramItem({ ...ok, repMin: 10, repMax: 10 })).toBeNull();
  });
});
