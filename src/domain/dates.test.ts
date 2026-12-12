import { describe, expect, it } from 'vitest';
import { addDays, isoWeekStart, dayKeyForDate, dayLabel, parseLocalDate, todayLocal } from './dates';
import { DAY_KEYS } from '../data/types';

describe('dates', () => {
  it('dayKeyForDate for all 7 days (2026-12-07 is Monday)', () => {
    const keys = [7, 8, 9, 10, 11, 12, 13].map((d) => dayKeyForDate(new Date(2026, 11, d)));
    expect(keys).toEqual([...DAY_KEYS]);
  });
  it('todayLocal uses local time', () => {
    expect(todayLocal(new Date(2026, 11, 12, 23, 59, 59))).toBe('2026-12-12');
    expect(todayLocal(new Date(2026, 0, 1, 0, 0, 1))).toBe('2026-01-01');
  });
  it('parseLocalDate is local midnight', () => {
    const d = parseLocalDate('2026-12-12');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 12, 0]);
  });
  it('dayLabel 14 labels per locale', () => {
    expect(DAY_KEYS.map((k) => dayLabel(k, 'short', 'tr'))).toEqual(['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']);
    expect(DAY_KEYS.map((k) => dayLabel(k, 'long', 'tr'))).toEqual([
      'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar',
    ]);
    expect(DAY_KEYS.map((k) => dayLabel(k, 'short', 'en'))).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(DAY_KEYS.map((k) => dayLabel(k, 'long', 'en'))).toEqual([
      'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
    ]);
  });

  it('addDays crosses month, year and leap boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-12-12', 0)).toBe('2026-12-12');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // across a DST change
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
  });
  it('isoWeekStart returns the Monday', () => {
    expect(isoWeekStart('2026-12-07')).toBe('2026-12-07'); // Monday
    expect(isoWeekStart('2026-12-12')).toBe('2026-12-07'); // Saturday
    expect(isoWeekStart('2026-12-13')).toBe('2026-12-07'); // Sunday
    expect(isoWeekStart('2027-01-01')).toBe('2026-12-28'); // Friday, previous year
    expect(isoWeekStart('2026-03-01')).toBe('2026-02-23');
  });
});
