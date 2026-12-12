import type { DayKey, LocalDate } from '../data/types';
import type { Locale } from '../i18n/locale';
import { translate } from '../i18n/translate';

const JS_DAY_TO_KEY: readonly DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 'YYYY-MM-DD' in the device's local time zone. */
export function todayLocal(now: Date = new Date()): LocalDate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function dayKeyForDate(d: Date): DayKey {
  return JS_DAY_TO_KEY[d.getDay()];
}

/** Local midnight of the given date. */
export function parseLocalDate(s: LocalDate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function dayLabel(key: DayKey, form: 'short' | 'long', locale: Locale): string {
  return translate(locale, `domain.day.${key}.${form}`);
}

function fmt(d: Date): LocalDate {
  return todayLocal(d);
}

/** Adds n calendar days (n may be negative) to a local date; DST-safe. */
export function addDays(date: LocalDate, n: number): LocalDate {
  const d = parseLocalDate(date);
  return fmt(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

/** The Monday on or before `date` (ISO week start). */
export function isoWeekStart(date: LocalDate): LocalDate {
  const dow = parseLocalDate(date).getDay(); // 0 = Sun
  return addDays(date, -((dow + 6) % 7));
}
