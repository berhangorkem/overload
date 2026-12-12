import { afterEach, describe, expect, it, vi } from 'vitest';
import { tr } from './tr';
import { en } from './en';
import { translate, readBootLocale, LANGUAGE_STORAGE_KEY } from './translate';
import type { TranslationKey } from './types';
import { common } from './tr/common';
import { nav } from './tr/nav';
import { pwa } from './tr/pwa';
import { domain } from './tr/domain';
import { today } from './tr/today';
import { workout } from './tr/workout';
import { program } from './tr/program';
import { exercises } from './tr/exercises';
import { progress } from './tr/progress';
import { history } from './tr/history';
import { settings } from './tr/settings';

type Dict = Record<string, string | { one: string; other: string }>;
const trD = tr as unknown as Dict;
const enD = en as unknown as Dict;

const namespaces: Record<string, object> = {
  common, nav, pwa, domain, today, workout, program, exercises, progress, history, settings,
};

function texts(m: string | { one: string; other: string }): string[] {
  return typeof m === 'string' ? [m] : [m.one, m.other];
}
function placeholders(m: string | { one: string; other: string }): string[] {
  const set = new Set<string>();
  for (const s of texts(m)) for (const x of s.matchAll(/\{(\w+)\}/g)) set.add(x[1]!);
  return [...set].sort();
}

describe('dictionaries', () => {
  it('tr and en have identical key sets', () => {
    expect(Object.keys(enD).sort()).toEqual(Object.keys(trD).sort());
  });

  it('every key starts with its namespace prefix', () => {
    for (const [ns, dict] of Object.entries(namespaces)) {
      for (const key of Object.keys(dict)) expect(key.startsWith(`${ns}.`), key).toBe(true);
    }
  });

  it('placeholders match between tr and en, and plain/plural shapes agree', () => {
    for (const key of Object.keys(trD)) {
      const a = trD[key]!;
      const b = enD[key]!;
      expect(typeof a === 'string', `${key} shape`).toBe(typeof b === 'string');
      expect(placeholders(b), `${key} placeholders`).toEqual(placeholders(a));
      if (typeof a !== 'string') expect(placeholders(a)).toContain('count');
    }
  });

  it('has no empty values', () => {
    for (const d of [trD, enD]) {
      for (const [key, m] of Object.entries(d)) {
        for (const s of texts(m)) expect(s.length, key).toBeGreaterThan(0);
      }
    }
  });
});

describe('translate', () => {
  it('interpolates params', () => {
    expect(translate('en', 'common.volumeKg', { value: '8,420' })).toBe('8,420 kg volume');
    expect(translate('tr', 'common.volumeKg', { value: '8.420' })).toBe('8.420 kg hacim');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(translate('en', 'common.volumeKg', { other: 1 })).toBe('{value} kg volume');
    expect(translate('en', 'common.volumeKg')).toBe('{value} kg volume');
  });

  it('selects plural forms', () => {
    expect(translate('en', 'common.setCount', { count: 1 })).toBe('1 set');
    expect(translate('en', 'common.setCount', { count: 2 })).toBe('2 sets');
    expect(translate('tr', 'common.setCount', { count: 1 })).toBe('1 set');
    expect(translate('tr', 'common.setCount', { count: 2 })).toBe('2 set');
  });

  it('returns the key for a missing key', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(translate('tr', 'no.such.key' as TranslationKey)).toBe('no.such.key');
  });
});

describe('readBootLocale', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('falls back to tr when missing, invalid, or storage throws', () => {
    vi.stubGlobal('localStorage', { getItem: () => null });
    expect(readBootLocale()).toBe('tr');
    vi.stubGlobal('localStorage', { getItem: () => 'de' });
    expect(readBootLocale()).toBe('tr');
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
    });
    expect(readBootLocale()).toBe('tr');
  });

  it('reads a stored valid locale', () => {
    const getItem = vi.fn(() => 'en');
    vi.stubGlobal('localStorage', { getItem });
    expect(readBootLocale()).toBe('en');
    expect(getItem).toHaveBeenCalledWith(LANGUAGE_STORAGE_KEY);
  });

  it('works when localStorage is not defined at all', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(readBootLocale()).toBe('tr');
  });
});
