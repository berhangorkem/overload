import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRepository } from '../data/RepositoryContext';
import { isLocale, type Locale } from './locale';
import {
  LANGUAGE_STORAGE_KEY,
  readBootLocale,
  setCurrentLocale,
  translate,
} from './translate';
import type { TFunction } from './types';

interface I18nContextValue {
  t: TFunction;
  locale: Locale;
  setLocale: (l: Locale) => Promise<void>;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider(p: { children: React.ReactNode }): React.JSX.Element {
  const repo = useRepository();
  const [locale, setLocaleState] = useState<Locale>(() => readBootLocale());

  // Settings.language is the source of truth: read on mount and on every settings/all change.
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      repo
        .getSettings()
        .then((s) => {
          if (!cancelled && isLocale(s.language)) setLocaleState(s.language);
        })
        .catch(() => {});
    };
    load();
    const unsubscribe = repo.subscribe((e) => {
      if (e.table === 'settings' || e.table === 'all') load();
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [repo]);

  useEffect(() => {
    setCurrentLocale(locale);
    document.documentElement.lang = locale;
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
    } catch {
      /* localStorage is only a boot hint */
    }
  }, [locale]);

  const t = useMemo<TFunction>(() => (key, params) => translate(locale, key, params), [locale]);

  const setLocale = useCallback(
    async (l: Locale) => {
      setLocaleState(l);
      await repo.updateSettings({ language: l });
    },
    [repo],
  );

  const value = useMemo(() => ({ t, locale, setLocale }), [t, locale, setLocale]);
  return <I18nContext.Provider value={value}>{p.children}</I18nContext.Provider>;
}

function useI18nContext(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useT/useLocale must be used inside I18nProvider');
  return ctx;
}

export function useT(): { t: TFunction; locale: Locale } {
  const { t, locale } = useI18nContext();
  return useMemo(() => ({ t, locale }), [t, locale]);
}

export function useLocale(): { locale: Locale; setLocale: (l: Locale) => Promise<void> } {
  const { locale, setLocale } = useI18nContext();
  return useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
}

