// Pure helpers shared by MemoryRepository and DexieRepository so both behave identically.
import { LOCALES } from '../i18n/locale';
import { normalizeForSearch } from '../domain/format';
import { validateProgramItem } from '../domain/programOps';
import { isEquipment } from '../domain/variants';
import { compareNames } from './queries';
import { RepoError } from './repository';
import {
  DEFAULT_SETTINGS,
  type ChangeEvent,
  type Equipment,
  type Exercise,
  type ProgramDay,
  type Settings,
  type WorkoutSession,
} from './types';

export class Emitter {
  private listeners = new Set<(e: ChangeEvent) => void>();
  subscribe(listener: (e: ChangeEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  emit(e: ChangeEvent): void {
    for (const l of [...this.listeners]) {
      try {
        l(e);
      } catch (err) {
        console.error('[repository] listener failed', err);
      }
    }
  }
}

export const nowIso = (): string => new Date().toISOString();

export function clone<T>(v: T): T {
  return structuredClone(v);
}

export function sortExercises(list: Exercise[]): Exercise[] {
  return [...list].sort((a, b) => compareNames(a.name, b.name));
}

/** Trims; throws VALIDATION NAME_BLANK / NAME_DUPLICATE. `others` = other non-deleted exercises.
 *  Equipment variants share a name (§12): two exercises may have the same name only if both have an
 *  equipment and the equipments differ. */
export function validateExerciseName(name: string, others: Exercise[], equipment?: Equipment): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed === '') throw new RepoError('VALIDATION', 'NAME_BLANK');
  const key = normalizeForSearch(trimmed);
  const clash = (e: Exercise) =>
    e.equipment === undefined || equipment === undefined || e.equipment === equipment;
  if (others.some((e) => clash(e) && normalizeForSearch(e.name) === key)) {
    throw new RepoError('VALIDATION', 'NAME_DUPLICATE');
  }
  return trimmed;
}

export const FAMILY_MAX_LENGTH = 60;

/** Non-empty after trim, ≤ 60 chars. Returns the trimmed value; throws VALIDATION INVALID_FAMILY. */
export function validateFamily(family: unknown): string {
  const t = typeof family === 'string' ? family.trim() : '';
  if (t === '' || t.length > FAMILY_MAX_LENGTH) throw new RepoError('VALIDATION', 'INVALID_FAMILY');
  return t;
}

/** One of EQUIPMENT; throws VALIDATION INVALID_EQUIPMENT. */
export function validateEquipment(equipment: unknown): Equipment {
  if (!isEquipment(equipment)) throw new RepoError('VALIDATION', 'INVALID_EQUIPMENT');
  return equipment;
}

/** Builds a new exercise from createExercise input (validated). `live` = all non-deleted exercises. */
export function buildNewExercise(
  input: { name: string; muscleGroup: Exercise['muscleGroup']; family?: string; equipment?: Equipment },
  live: Exercise[],
  id: string,
  now: string,
): Exercise {
  const equipment = input.equipment !== undefined ? validateEquipment(input.equipment) : undefined;
  const family = input.family !== undefined ? validateFamily(input.family) : undefined;
  const name = validateExerciseName(input.name, live, equipment);
  const ex: Exercise = { id, name, muscleGroup: input.muscleGroup, createdAt: now, updatedAt: now, deletedAt: null };
  if (family !== undefined) ex.family = family;
  if (equipment !== undefined) ex.equipment = equipment;
  return ex;
}

/** Applies an updateExercise patch to `cur` (validated). `live` = all non-deleted exercises (may include `cur`). */
export function applyExercisePatch(
  cur: Exercise,
  patch: Partial<Pick<Exercise, 'name' | 'muscleGroup' | 'alternativeIds'>> & {
    family?: string | null;
    equipment?: Equipment | null;
  },
  live: Exercise[],
  now: string,
): Exercise {
  const next: Exercise = { ...cur, updatedAt: now };
  if (patch.equipment === null) delete next.equipment;
  else if (patch.equipment !== undefined) next.equipment = validateEquipment(patch.equipment);
  if (patch.family === null) delete next.family;
  else if (patch.family !== undefined) next.family = validateFamily(patch.family);
  if (patch.name !== undefined || patch.equipment !== undefined) {
    const name = patch.name ?? cur.name;
    const trimmed = typeof name === 'string' ? name.trim() : '';
    const unchanged =
      trimmed !== '' &&
      next.equipment === cur.equipment &&
      normalizeForSearch(trimmed) === normalizeForSearch(cur.name);
    // Unchanged identity (same normalized name + same equipment) skips the duplicate check: seed rows inserted later
    // may share the name, and that must not make the user's own exercise uneditable.
    next.name = unchanged
      ? trimmed
      : validateExerciseName(name, live.filter((e) => e.id !== cur.id), next.equipment);
  }
  if (patch.muscleGroup !== undefined) next.muscleGroup = patch.muscleGroup;
  if (patch.alternativeIds !== undefined) {
    next.alternativeIds = validateAlternatives(cur.id, patch.alternativeIds, live);
  }
  return next;
}

/** Alternatives must exist (non-deleted), not include the exercise itself, and be unique. */
export function validateAlternatives(id: string, alts: string[], live: Exercise[]): string[] {
  const known = new Set(live.map((e) => e.id));
  const seen = new Set<string>();
  for (const a of alts) {
    if (typeof a !== 'string' || a === id || seen.has(a) || !known.has(a)) {
      throw new RepoError('VALIDATION', 'INVALID_ALTERNATIVES');
    }
    seen.add(a);
  }
  return [...alts];
}

export function isValidRestSeconds(n: unknown): boolean {
  return typeof n === 'number' && Number.isInteger(n) && n >= 30 && n <= 600 && (n - 30) % 15 === 0;
}

export function validateProgramDay(day: ProgramDay): void {
  for (const item of day.items) {
    if (validateProgramItem(item)) throw new RepoError('VALIDATION', 'INVALID_TARGETS');
  }
}

export function validateSettingsPatch(patch: Partial<Settings>): void {
  if (patch.language !== undefined && !LOCALES.includes(patch.language)) {
    throw new RepoError('VALIDATION', 'INVALID_LANGUAGE');
  }
  if (patch.restSeconds !== undefined && !isValidRestSeconds(patch.restSeconds)) {
    throw new RepoError('VALIDATION', 'INVALID_REST_SECONDS');
  }
  if (
    patch.weightIncrementKg !== undefined &&
    !(Number.isFinite(patch.weightIncrementKg) && patch.weightIncrementKg > 0)
  ) {
    throw new RepoError('VALIDATION', 'INVALID_INCREMENT');
  }
}

export function mergeSettings(stored: Partial<Settings>): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    const v = stored[k];
    if (v !== undefined) (out as unknown as Record<string, unknown>)[k] = v;
  }
  return out;
}

export function uniqueExerciseIds(s: Pick<WorkoutSession, 'entries'>): string[] {
  return [...new Set(s.entries.map((e) => e.exerciseId))];
}

export function prepareForSave(s: WorkoutSession, now: string): WorkoutSession {
  return { ...clone(s), exerciseIds: uniqueExerciseIds(s), updatedAt: now };
}

export const PROGRAM_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export function sortProgram(days: ProgramDay[]): ProgramDay[] {
  return [...days].sort((a, b) => a.weekday - b.weekday);
}
