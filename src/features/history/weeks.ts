import type { DayKey, LocalDate, ProgramDay, WorkoutSession } from '../../data';
import { DAY_KEYS } from '../../data';
import { addDays, isoWeekStart } from '../../domain/dates';

export interface WeekGroup {
  weekStart: LocalDate;
  sessions: WorkoutSession[];
}

/** Groups sessions (any order) into ISO weeks, newest week first, sessions newest first within a week. */
export function groupByWeek(sessions: WorkoutSession[]): WeekGroup[] {
  const map = new Map<LocalDate, WorkoutSession[]>();
  for (const s of sessions) {
    const k = isoWeekStart(s.date);
    const arr = map.get(k);
    if (arr) arr.push(s);
    else map.set(k, [s]);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([weekStart, list]) => ({
      weekStart,
      sessions: [...list].sort((a, b) => (a.date === b.date ? (a.startedAt < b.startedAt ? 1 : -1) : a.date < b.date ? 1 : -1)),
    }));
}

export type DayStatus = 'done' | 'missed' | 'upcoming';
export interface AdherenceDay {
  key: DayKey;
  date: LocalDate;
  status: DayStatus;
}

/** One entry per non-rest program day: done if a session of that plan (dayKey) exists in the week,
 *  regardless of calendar date; otherwise missed (its weekday is already past) or upcoming. */
export function weekAdherence(
  week: WeekGroup,
  program: ProgramDay[],
  today: LocalDate,
): { days: AdherenceDay[]; done: number; total: number } {
  const planned = new Set(week.sessions.map((s) => s.dayKey).filter((k): k is DayKey => k !== null));
  const days = program
    .filter((d) => !d.isRest)
    .sort((a, b) => a.weekday - b.weekday)
    .map((d) => {
      const date = addDays(week.weekStart, DAY_KEYS.indexOf(d.id));
      const status: DayStatus = planned.has(d.id) ? 'done' : date < today ? 'missed' : 'upcoming';
      return { key: d.id, date, status };
    });
  return { days, done: days.filter((d) => d.status === 'done').length, total: days.length };
}

/**
 * Week range text from a short-date formatter: same month → "7–13 Ara" / "Dec 7–13";
 * different months → "29 Ara – 4 Oca" / "Dec 29 – Jan 4". Locale-agnostic string logic.
 */
export function weekRangeText(weekStart: LocalDate, fmtShort: (d: LocalDate) => string): string {
  const end = addDays(weekStart, 6);
  const from = fmtShort(weekStart);
  const to = fmtShort(end);
  if (weekStart.slice(0, 7) !== end.slice(0, 7)) return `${from} – ${to}`;
  const suffix = /\D+$/.exec(from)?.[0];
  if (suffix && to.endsWith(suffix)) return `${from.slice(0, -suffix.length)}–${to}`;
  const prefix = /^\D+/.exec(to)?.[0];
  if (prefix && from.startsWith(prefix)) return `${from}–${to.slice(prefix.length)}`;
  return `${from} – ${to}`;
}
