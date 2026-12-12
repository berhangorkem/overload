import { describe, expect, it } from 'vitest';
import { dayKeyForDate, dayLabel, parseLocalDate, todayLocal } from './dates';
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
});
