import type { Equipment, Exercise } from '../../data';
import { normalizeForSearch } from '../../domain/format';
import { EQUIPMENT, EQUIPMENT_LABEL, equipmentRank, exerciseLabel } from '../../domain/variants';

/** Text the picker search runs against: name plus the (English) equipment label. */
export function exerciseSearchText(ex: Pick<Exercise, 'name' | 'equipment'>): string {
  return ex.equipment ? `${ex.name} ${EQUIPMENT_LABEL[ex.equipment]}` : ex.name;
}

/** `normalizedQuery` must already be passed through normalizeForSearch. */
export function matchesExerciseQuery(
  ex: Pick<Exercise, 'name' | 'equipment'>,
  normalizedQuery: string,
): boolean {
  if (normalizedQuery === '') return true;
  return normalizeForSearch(exerciseSearchText(ex)).includes(normalizedQuery);
}

/** Plain-text label: "Name" or "Name · Equipment" (uses exerciseLabel). */
export function exerciseLabelText(ex: Exercise, all: Exercise[]): string {
  const l = exerciseLabel(ex, all);
  return l.equipment ? `${l.name} · ${l.equipment}` : l.name;
}

export type PickerVariant = {
  exercise: Exercise;
  disabled: boolean;
  /** sub-row must show the full name (+ equipment) instead of the equipment label alone */
  showName: boolean;
};

export type PickerRow =
  | { kind: 'single'; exercise: Exercise }
  | {
      kind: 'family';
      key: string;
      /** shortest variant name in the family */
      name: string;
      muscleGroup: Exercise['muscleGroup'];
      variants: PickerVariant[];
      /** a query is active: initial expanded state is open */
      autoExpand: boolean;
    };

/**
 * One row per movement family (>= 2 variants in `all`); other exercises are plain rows.
 * Plain rows excluded by `excludedIds` are hidden; excluded variants of a family stay visible but
 * disabled (the family stays visible even if all its matching variants are disabled).
 * Row order = first appearance in `all`.
 */
export function buildPickerRows(
  all: Exercise[],
  excludedIds: ReadonlySet<string>,
  normalizedQuery: string,
): PickerRow[] {
  const members = new Map<string, Exercise[]>();
  for (const e of all) if (e.family) members.set(e.family, [...(members.get(e.family) ?? []), e]);
  const rows: PickerRow[] = [];
  const familyRows = new Map<string, Extract<PickerRow, { kind: 'family' }>>();
  for (const e of all) {
    if (!matchesExerciseQuery(e, normalizedQuery)) continue;
    const fam = e.family ? members.get(e.family) : undefined;
    if (e.family && fam && fam.length >= 2) {
      let row = familyRows.get(e.family);
      if (!row) {
        const name = fam.reduce((m, x) => (x.name.length < m.length ? x.name : m), fam[0].name);
        row = {
          kind: 'family',
          key: e.family,
          name,
          muscleGroup: e.muscleGroup,
          variants: [],
          autoExpand: normalizedQuery !== '',
        };
        familyRows.set(e.family, row);
        rows.push(row);
      }
      const equipmentUnique =
        !!e.equipment && fam.filter((x) => x.equipment === e.equipment).length === 1;
      row.variants.push({
        exercise: e,
        disabled: excludedIds.has(e.id),
        showName: e.name !== row.name || !equipmentUnique,
      });
    } else if (!excludedIds.has(e.id)) {
      rows.push({ kind: 'single', exercise: e });
    }
  }
  for (const r of rows) {
    if (r.kind === 'family') {
      r.variants.sort((a, b) => equipmentRank(a.exercise.equipment) - equipmentRank(b.exercise.equipment));
    }
  }
  return rows;
}

/**
 * Equipment options (null = none) that are NOT available for a new exercise with this name (server rule):
 * an existing exercise with no equipment blocks every option; one with equipment also blocks "none".
 */
export function takenEquipmentForName(all: Exercise[], name: string): Set<Equipment | null> {
  const n = normalizeForSearch(name.trim());
  const out = new Set<Equipment | null>();
  for (const e of all) if (normalizeForSearch(e.name) === n) out.add(e.equipment ?? null);
  if (out.has(null)) for (const eq of EQUIPMENT) out.add(eq);
  else if (out.size > 0) out.add(null);
  return out;
}
