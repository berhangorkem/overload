import type { ProgramDay, ProgramItem } from '../data/types';
import type { MessageRef } from '../i18n/types';

export function addProgramItem(
  _day: ProgramDay,
  _exerciseId: string,
  _t?: Partial<Omit<ProgramItem, 'id' | 'exerciseId'>>,
): ProgramDay {
  throw new Error('TODO');
}
export function updateProgramItem(
  _day: ProgramDay,
  _itemId: string,
  _patch: Partial<Omit<ProgramItem, 'id'>>,
): ProgramDay {
  throw new Error('TODO');
}
export function removeProgramItem(_day: ProgramDay, _itemId: string): ProgramDay {
  throw new Error('TODO');
}
export function moveProgramItem(_day: ProgramDay, _itemId: string, _dir: -1 | 1): ProgramDay {
  throw new Error('TODO');
}
/** MessageRef with a domain.validation.* key, or null. Never a final string. */
export function validateProgramItem(_item: ProgramItem): MessageRef | null {
  throw new Error('TODO');
}
