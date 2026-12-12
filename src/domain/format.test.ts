import { describe, expect, it } from 'vitest';
import {
  dayTitle, formatDate, formatDateShort, formatDuration, formatKg, formatMonthYear, formatNumber,
  formatSets, formatTime, muscleGroupLabel, normalizeForSearch, parseDecimal, sessionTitle,
} from './format';
import { newId } from './ids';

describe('parseDecimal', () => {
  it('parses both separators', () => {
    expect(parseDecimal('82,5')).toBe(82.5);
    expect(parseDecimal('82.5')).toBe(82.5);
    expect(parseDecimal(' 80 ')).toBe(80);
    expect(parseDecimal('0')).toBe(0);
    expect(parseDecimal('1.234')).toBe(1.234);
    expect(Object.is(parseDecimal('-0'), 0)).toBe(true);
    expect(Object.is(parseDecimal('-0,0'), 0)).toBe(true);
  });
  it('rejects junk', () => {
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('   ')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('1,2,3')).toBeNull();
    expect(parseDecimal('12abc')).toBeNull();
  });
});

describe('locale formatting', () => {
  it('numbers', () => {
    expect(formatKg(82.5, 'tr')).toBe('82,5');
    expect(formatKg(82.5, 'en')).toBe('82.5');
    expect(formatKg(80, 'tr')).toBe('80');
    expect(formatKg(1.256, 'en')).toBe('1.26');
    expect(formatNumber(8420, 'tr')).toBe('8.420');
    expect(formatNumber(8420, 'en')).toBe('8,420');
    expect(formatNumber(1.234, 'en', 1)).toBe('1.2');
  });
  it('dates', () => {
    expect(formatDate('2026-12-12', 'tr')).toBe('12 Ara 2026');
    expect(formatDate('2026-12-12', 'en')).toBe('Dec 12, 2026');
    expect(formatDateShort('2026-12-12', 'tr')).toBe('12 Ara');
    expect(formatDateShort('2026-12-12', 'en')).toBe('Dec 12');
    expect(formatMonthYear('2026-12-12', 'tr')).toBe('Aralık 2026');
    expect(formatMonthYear('2026-12-12', 'en')).toBe('December 2026');
  });
  it('time (device time zone)', () => {
    const iso = new Date(2026, 11, 12, 18, 42).toISOString();
    expect(formatTime(iso, 'tr')).toBe('18:42');
    expect(formatTime(iso, 'en')).toBe('6:42 PM');
    expect(formatTime(new Date(2026, 11, 12, 0, 5).toISOString(), 'tr')).toBe('00:05');
  });
  it('duration', () => {
    expect(formatDuration(65, 'tr')).toBe('1 sa 5 dk');
    expect(formatDuration(65, 'en')).toBe('1 h 5 min');
    expect(formatDuration(48, 'tr')).toBe('48 dk');
    expect(formatDuration(48, 'en')).toBe('48 min');
    expect(formatDuration(60, 'en')).toBe('1 h 0 min');
  });
  it('sets', () => {
    const s = [{ weightKg: 80, reps: 6 }, { weightKg: 82.5, reps: 5 }];
    expect(formatSets(s, 'tr')).toBe('80×6, 82,5×5');
    expect(formatSets(s, 'en')).toBe('80×6, 82.5×5');
    expect(formatSets([], 'en')).toBe('');
  });
  it('labels', () => {
    expect(muscleGroupLabel('shoulders', 'tr')).toBe('Omuz');
    expect(muscleGroupLabel('shoulders', 'en')).toBe('Shoulders');
  });
});

describe('titles', () => {
  it('dayTitle', () => {
    for (const l of ['tr', 'en'] as const) {
      expect(dayTitle({ id: 'mon', title: 'Göğüs', isRest: false }, l)).toBe('Göğüs');
    }
    expect(dayTitle({ id: 'thu', title: '', isRest: true }, 'tr')).toBe('Dinlenme');
    expect(dayTitle({ id: 'thu', title: '', isRest: true }, 'en')).toBe('Rest day');
    expect(dayTitle({ id: 'tue', title: '  ', isRest: false }, 'en')).toBe('Tuesday');
    expect(dayTitle({ id: 'tue', title: '', isRest: false }, 'tr')).toBe('Salı');
  });
  it('sessionTitle', () => {
    expect(sessionTitle({ title: 'X', dayKey: 'mon' }, 'en')).toBe('X');
    expect(sessionTitle({ title: null, dayKey: 'mon' }, 'en')).toBe('Monday');
    expect(sessionTitle({ title: null, dayKey: null }, 'tr')).toBe('Serbest antrenman');
    expect(sessionTitle({ title: null, dayKey: null }, 'en')).toBe('Free workout');
  });
});

describe('normalizeForSearch / ids', () => {
  it('folds Turkish', () => {
    expect(normalizeForSearch('İncline ŞIK')).toBe('incline sik');
    expect(normalizeForSearch('  Göğüs Çalışması ')).toBe('gogus calismasi');
  });
  it('newId produces unique uuid-shaped ids, also via fallback', () => {
    const a = newId();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newId()).not.toBe(a);
    const orig = crypto.randomUUID;
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
    try {
      expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    } finally {
      Object.defineProperty(crypto, 'randomUUID', { value: orig, configurable: true });
    }
  });
});
