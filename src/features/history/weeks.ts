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

/** One entry per non-rest program day: done if a session exists on that date, else missed (past) / upcoming. */
export function weekAdherence(
  week: WeekGroup,
  program: ProgramDay[],
  today: LocalDate,
): { days: AdherenceDay[]; done: number; total: number } {
  const dates = new Set(week.sessions.map((s) => s.date));
  const days = program
    .filter((d) => !d.isRest)
    .sort((a, b) => a.weekday - b.weekday)
    .map((d) => {
      const date = addDays(week.weekStart, DAY_KEYS.indexOf(d.id));
      const status: DayStatus = dates.has(date) ? 'done' : date < today ? 'missed' : 'upcoming';
      return { key: d.id, date, status };
    });
  return { days, done: days.filter((d) => d.status === 'done').length, total: days.length };
}
