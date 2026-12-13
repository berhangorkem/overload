import { describe, expect, it } from 'vitest';
import type { DayKey, ProgramDay, WorkoutSession } from '../../data';
import { groupByWeek, weekAdherence, weekRangeText } from './weeks';
import { addDays, isoWeekStart } from '../../domain/dates';

const ses = (id: string, date: string): WorkoutSession =>
  ({ id, date, startedAt: `${date}T10:00:00.000Z` }) as WorkoutSession;
const day = (id: DayKey, weekday: number, isRest = false): ProgramDay =>
  ({ id, weekday, isRest, title: '', items: [] }) as unknown as ProgramDay;
const program = [day('mon', 1), day('tue', 2), day('wed', 3), day('thu', 4, true), day('fri', 5), day('sat', 6), day('sun', 7, true)];

describe('date helpers', () => {
  it('weekStart is Monday', () => {
    expect(isoWeekStart('2026-12-12')).toBe('2026-12-07'); // Saturday
    expect(isoWeekStart('2026-12-07')).toBe('2026-12-07');
    expect(isoWeekStart('2026-12-13')).toBe('2026-12-07'); // Sunday
  });
  it('addDays crosses months', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  });
});

describe('groupByWeek', () => {
  it('groups newest week first', () => {
    const g = groupByWeek([ses('a', '2026-12-01'), ses('b', '2026-12-08'), ses('c', '2026-12-09'), ses('d', '2026-12-07')]);
    expect(g.map((w) => w.weekStart)).toEqual(['2026-12-07', '2026-11-30']);
    expect(g[0].sessions.map((s) => s.id)).toEqual(['c', 'b', 'd']);
  });
});

const plan = (id: string, date: string, dayKey: DayKey | null): WorkoutSession =>
  ({ ...ses(id, date), dayKey }) as WorkoutSession;

describe('weekAdherence', () => {
  it('counts plans by dayKey, not by calendar date', () => {
    // Monday + Tuesday plans both trained on Sunday
    const week = groupByWeek([plan('a', '2026-12-13', 'mon'), plan('b', '2026-12-13', 'tue')])[0];
    const r = weekAdherence(week, program, '2026-12-13');
    expect(r.done).toBe(2);
    expect(r.days.map((d) => d.status)).toEqual(['done', 'done', 'missed', 'missed', 'missed']);
  });
  it('scratch sessions do not count', () => {
    const week = groupByWeek([plan('a', '2026-12-07', null)])[0];
    expect(weekAdherence(week, program, '2026-12-20').done).toBe(0);
  });
  it('upcoming for future days of the current week', () => {
    const week = groupByWeek([plan('a', '2026-12-07', 'mon')])[0];
    const r = weekAdherence(week, program, '2026-12-10');
    expect(r.days.map((d) => d.status)).toEqual(['done', 'missed', 'missed', 'upcoming', 'upcoming']);
  });
});

describe('weekRangeText', () => {
  const tr = (d: string) => `${Number(d.slice(8))} ${d.slice(5, 7) === '12' ? 'Ara' : d.slice(5, 7) === '01' ? 'Oca' : 'Kas'}`;
  const en = (d: string) => `${d.slice(5, 7) === '12' ? 'Dec' : d.slice(5, 7) === '01' ? 'Jan' : 'Nov'} ${Number(d.slice(8))}`;
  it('same month', () => {
    expect(weekRangeText('2026-12-07', tr)).toBe('7–13 Ara');
    expect(weekRangeText('2026-12-07', en)).toBe('Dec 7–13');
  });
  it('cross month', () => {
    expect(weekRangeText('2026-12-28', tr)).toBe('28 Ara – 3 Oca');
    expect(weekRangeText('2026-12-28', en)).toBe('Dec 28 – Jan 3');
  });
});
