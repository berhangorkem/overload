// Equipment variants (§12.1). Pure helpers, no storage access.
import { EQUIPMENT, type Equipment, type Exercise } from '../data/types';
import { normalizeForSearch } from './format';

export { EQUIPMENT };
export type { Equipment };

/** Equipment labels. English in both UI languages: they are part of exercise naming (§0 rule 9). */
export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  smith: 'Smith',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
};

export function isEquipment(x: unknown): x is Equipment {
  return typeof x === 'string' && (EQUIPMENT as readonly string[]).includes(x);
}

/** Canonical EQUIPMENT order; absent/unknown equipment sorts last. */
export function equipmentRank(e: Equipment | undefined): number {
  const i = e === undefined ? -1 : EQUIPMENT.indexOf(e);
  return i < 0 ? EQUIPMENT.length : i;
}

function compareVariants(a: Exercise, b: Exercise): number {
  return (
    equipmentRank(a.equipment) - equipmentRank(b.equipment) ||
    a.name.localeCompare(b.name, 'tr') ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

/**
 * Non-deleted exercises sharing `ex.family`, ordered by EQUIPMENT order (then name, then id).
 * `ex` itself is always included. `[ex]` when `ex` has no family.
 */
export function variantsOf(ex: Exercise, all: Exercise[]): Exercise[] {
  if (!ex.family) return [ex];
  const out = all.filter((e) => e.family === ex.family && e.deletedAt === null && e.id !== ex.id);
  out.push(ex);
  return out.sort(compareVariants);
}

/**
 * Display label: the stored name, plus the equipment label when the exercise has equipment and either its family has
 * at least 2 non-deleted variants or another non-deleted exercise has the same name (case/diacritic-insensitive),
 * so same-name rows stay distinguishable. The UI renders a muted "· Dumbbell" suffix when present.
 */
export function exerciseLabel(ex: Exercise, all: Exercise[]): { name: string; equipment: string | null } {
  if (!ex.equipment || !isEquipment(ex.equipment)) return { name: ex.name, equipment: null };
  let shown = variantsOf(ex, all).filter((e) => e.deletedAt === null).length >= 2;
  if (!shown) {
    const key = normalizeForSearch(ex.name);
    shown = all.some((e) => e.id !== ex.id && e.deletedAt === null && normalizeForSearch(e.name) === key);
  }
  return { name: ex.name, equipment: shown ? EQUIPMENT_LABEL[ex.equipment] : null };
}
