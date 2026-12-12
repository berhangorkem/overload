import { describe, expect, it } from 'vitest';
import type { DayKey, ProgramDay, WorkoutSession } from '../../data';
import { groupByWeek, weekAdherence } from './weeks';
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

describe('weekAdherence', () => {
  it('marks done, missed and upcoming', () => {
    const week = groupByWeek([ses('a', '2026-12-07'), ses('b', '2026-12-09')])[0];
    const r = weekAdherence(week, program, '2026-12-10');
    expect(r.total).toBe(5);
    expect(r.done).toBe(2);
    expect(r.days.map((d) => d.status)).toEqual(['done', 'missed', 'done', 'upcoming', 'upcoming']);
  });
  it('past week misses are missed', () => {
    const week = groupByWeek([ses('a', '2026-12-07')])[0];
    expect(weekAdherence(week, program, '2026-12-20').days.filter((d) => d.status === 'missed')).toHaveLength(4);
  });
});
