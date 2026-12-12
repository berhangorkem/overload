import type {
  ISODateTime,
  LocalDate,
  MuscleGroup,
  PerformedSet,
  ProgramDay,
  WorkoutSession,
} from '../data/types';
import type { Locale } from '../i18n/locale';
import { translate } from '../i18n/translate';
import { dayLabel } from './dates';

export function formatKg(_n: number, _locale: Locale): string {
  throw new Error('TODO');
}
export function formatNumber(_n: number, _locale: Locale, _maxFrac?: number): string {
  throw new Error('TODO');
}
export function formatDate(_d: LocalDate, _locale: Locale): string {
  throw new Error('TODO');
}
export function formatDateShort(_d: LocalDate, _locale: Locale): string {
  throw new Error('TODO');
}
export function formatMonthYear(_d: LocalDate, _locale: Locale): string {
  throw new Error('TODO');
}
export function formatTime(_iso: ISODateTime, _locale: Locale): string {
  throw new Error('TODO');
}
export function formatDuration(_min: number, _locale: Locale): string {
  throw new Error('TODO');
}
export function formatSets(_sets: PerformedSet[], _locale: Locale): string {
  throw new Error('TODO');
}
/** Locale-independent: accepts ',' or '.' as decimal separator. */
export function parseDecimal(_s: string): number | null {
  throw new Error('TODO');
}
/** Locale-independent: Turkish-diacritic-folding search normalizer. */
export function normalizeForSearch(_s: string): string {
  throw new Error('TODO');
}
export function muscleGroupLabel(g: MuscleGroup, locale: Locale): string {
  return translate(locale, `domain.muscle.${g}`);
}
export function dayTitle(day: Pick<ProgramDay, 'id' | 'title' | 'isRest'>, locale: Locale): string {
  return day.title.trim() || (day.isRest ? translate(locale, 'domain.restDay') : dayLabel(day.id, 'long', locale));
}
export function sessionTitle(s: Pick<WorkoutSession, 'title' | 'dayKey'>, locale: Locale): string {
  return s.title ?? (s.dayKey ? dayLabel(s.dayKey, 'long', locale) : translate(locale, 'domain.freeWorkout'));
}
