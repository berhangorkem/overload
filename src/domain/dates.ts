import type { DayKey, LocalDate } from '../data/types';
import type { Locale } from '../i18n/locale';
import { translate } from '../i18n/translate';

export function todayLocal(_now?: Date): LocalDate {
  throw new Error('TODO');
}
export function dayKeyForDate(_d: Date): DayKey {
  throw new Error('TODO');
}
export function parseLocalDate(_s: LocalDate): Date {
  throw new Error('TODO');
}
export function dayLabel(key: DayKey, form: 'short' | 'long', locale: Locale): string {
  return translate(locale, `domain.day.${key}.${form}`);
}
