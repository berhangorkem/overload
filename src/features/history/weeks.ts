import type { DayKey, LocalDate, ProgramDay, WorkoutSession } from '../../data';
import { DAY_KEYS } from '../../data';

// Local helpers (fallback; the same arithmetic as the shared date helpers, kept pure and timezone-safe).
function parse(s: LocalDate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function fmt(d: Date): LocalDate {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addDaysLocal(date: LocalDate, n: number): LocalDate {
  const d = parse(date);
  d.setDate(d.getDate() + n);
  return fmt(d);
}
/** Monday of the ISO week containing `date`. */
export function weekStartLocal(date: LocalDate): LocalDate {
  const d = parse(date);
  return addDaysLocal(date, -((d.getDay() + 6) % 7));
}

export interface WeekGroup {
  weekStart: LocalDate;
  sessions: WorkoutSession[];
}

/** Groups sessions (any order) into ISO weeks, newest week first, sessions newest first within a week. */
export function groupByWeek(sessions: WorkoutSession[]): WeekGroup[] {
  const map = new Map<LocalDate, WorkoutSession[]>();
  for (const s of sessions) {
    const k = weekStartLocal(s.date);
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
      const date = addDaysLocal(week.weekStart, DAY_KEYS.indexOf(d.id));
      const status: DayStatus = dates.has(date) ? 'done' : date < today ? 'missed' : 'upcoming';
      return { key: d.id, date, status };
    });
  return { days, done: days.filter((d) => d.status === 'done').length, total: days.length };
}
