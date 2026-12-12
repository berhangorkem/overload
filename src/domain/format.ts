import type {
  ISODateTime,
  LocalDate,
  MuscleGroup,
  PerformedSet,
  ProgramDay,
  WorkoutSession,
} from '../data/types';
import { LOCALE_TAGS, type Locale } from '../i18n/locale';
import { translate } from '../i18n/translate';
import { dayLabel, parseLocalDate } from './dates';

const numberFormats = new Map<string, Intl.NumberFormat>();
function nf(locale: Locale, maxFrac: number): Intl.NumberFormat {
  const k = `${locale}:${maxFrac}`;
  let f = numberFormats.get(k);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: maxFrac });
    numberFormats.set(k, f);
  }
  return f;
}

export function formatKg(n: number, locale: Locale): string {
  return nf(locale, 2).format(n);
}

export function formatNumber(n: number, locale: Locale, maxFrac = 0): string {
  return nf(locale, maxFrac).format(n);
}

export function formatDate(d: LocalDate, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parseLocalDate(d));
}

export function formatDateShort(d: LocalDate, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], { day: 'numeric', month: 'short' }).format(
    parseLocalDate(d),
  );
}

export function formatMonthYear(d: LocalDate, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], { month: 'long', year: 'numeric' }).format(
    parseLocalDate(d),
  );
}

export function formatTime(iso: ISODateTime, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    hour: locale === 'en' ? 'numeric' : '2-digit',
    minute: '2-digit',
    hour12: locale === 'en',
  })
    .format(new Date(iso))
    .replace(/[\u202f\u00a0]/g, ' ');
}

export function formatDuration(min: number, locale: Locale): string {
  const total = Math.max(0, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0) return translate(locale, 'domain.duration.hm', { h, m });
  return translate(locale, 'domain.duration.m', { m });
}

export function formatSets(sets: PerformedSet[], locale: Locale): string {
  return sets.map((s) => `${formatKg(s.weightKg, locale)}×${s.reps}`).join(', ');
}

/** Locale-independent: ',' or '.' as decimal separator. */
export function parseDecimal(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (t === '') return null;
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return n === 0 ? 0 : n; // normalises -0
}

/** Locale-independent: Turkish-diacritic-folding search normalizer. */
export function normalizeForSearch(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/̇/g, '')
    .trim();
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
