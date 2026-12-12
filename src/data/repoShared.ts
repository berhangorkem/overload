// Pure helpers shared by MemoryRepository and DexieRepository so both behave identically.
import { LOCALES } from '../i18n/locale';
import { normalizeForSearch } from '../domain/format';
import { validateProgramItem } from '../domain/programOps';
import { compareNames } from './queries';
import { RepoError } from './repository';
import {
  DEFAULT_SETTINGS,
  type ChangeEvent,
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

/** Trims; throws VALIDATION NAME_BLANK / NAME_DUPLICATE. `others` = other non-deleted exercises. */
export function validateExerciseName(name: string, others: Exercise[]): string {
  const trimmed = name.trim();
  if (trimmed === '') throw new RepoError('VALIDATION', 'NAME_BLANK');
  const key = normalizeForSearch(trimmed);
  if (others.some((e) => normalizeForSearch(e.name) === key)) {
    throw new RepoError('VALIDATION', 'NAME_DUPLICATE');
  }
  return trimmed;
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
