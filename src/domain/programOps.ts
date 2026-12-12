import type { ProgramDay, ProgramItem } from '../data/types';
import type { MessageRef } from '../i18n/types';
import { newId } from './ids';

export const TARGET_SETS_MAX = 10;
export const REPS_MAX = 50;

export function addProgramItem(
  day: ProgramDay,
  exerciseId: string,
  t?: Partial<Omit<ProgramItem, 'id' | 'exerciseId'>>,
): ProgramDay {
  const item: ProgramItem = {
    id: newId(),
    exerciseId,
    targetSets: 2,
    repMin: 8,
    repMax: 10,
    intensity: '',
    note: '',
    ...t,
  };
  return { ...day, items: [...day.items, item] };
}

export function updateProgramItem(
  day: ProgramDay,
  itemId: string,
  patch: Partial<Omit<ProgramItem, 'id'>>,
): ProgramDay {
  return { ...day, items: day.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)) };
}

export function removeProgramItem(day: ProgramDay, itemId: string): ProgramDay {
  return { ...day, items: day.items.filter((it) => it.id !== itemId) };
}

export function moveProgramItem(day: ProgramDay, itemId: string, dir: -1 | 1): ProgramDay {
  const i = day.items.findIndex((it) => it.id === itemId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= day.items.length) return day;
  const items = [...day.items];
  [items[i], items[j]] = [items[j], items[i]];
  return { ...day, items };
}

export function validateProgramItem(item: ProgramItem): MessageRef | null {
  if (!Number.isInteger(item.targetSets) || item.targetSets < 1 || item.targetSets > TARGET_SETS_MAX) {
    return { key: 'domain.validation.targetSets', params: { min: 1, max: TARGET_SETS_MAX } };
  }
  if (!Number.isInteger(item.repMin) || item.repMin < 1 || item.repMin > REPS_MAX) {
    return { key: 'domain.validation.repMin', params: { min: 1, max: REPS_MAX } };
  }
  if (!Number.isInteger(item.repMax) || item.repMax > REPS_MAX) {
    return { key: 'domain.validation.repMax', params: { min: item.repMin, max: REPS_MAX } };
  }
  if (item.repMax < item.repMin) return { key: 'domain.validation.repRange' };
  return null;
}
