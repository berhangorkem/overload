import { DEFAULT_LOCALE, LOCALE_TAGS, isLocale, type Locale } from './locale';
import type { Message } from './messages';
import type { TParams, TranslationKey } from './types';
import { tr } from './tr';
import { en } from './en';

export const LANGUAGE_STORAGE_KEY = 'overload.language';

const dictionaries: Record<Locale, Record<string, Message>> = { tr, en };

const pluralRules: Partial<Record<Locale, Intl.PluralRules>> = {};
function rulesFor(locale: Locale): Intl.PluralRules {
  return (pluralRules[locale] ??= new Intl.PluralRules(LOCALE_TAGS[locale]));
}

export function translate(locale: Locale, key: TranslationKey, params?: TParams): string {
  const msg = dictionaries[locale][key];
  if (msg === undefined) {
    if (import.meta.env?.DEV) console.warn(`[i18n] missing key: ${key}`);
    return key;
  }
  let text: string;
  if (typeof msg === 'string') {
    text = msg;
  } else {
    const count = Number(params?.count);
    text = rulesFor(locale).select(count) === 'one' ? msg.one : msg.other;
  }
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

let currentLocale: Locale = DEFAULT_LOCALE;

/** Current UI locale (module state, written by I18nProvider). */
export function getLocale(): Locale {
  return currentLocale;
}

/** Called by I18nProvider only. */
export function setCurrentLocale(l: Locale): void {
  currentLocale = l;
}

/** translate(getLocale(), ...) for non-React code (class ErrorBoundary). */
export function tStatic(key: TranslationKey, params?: TParams): string {
  return translate(currentLocale, key, params);
}

/** localStorage[LANGUAGE_STORAGE_KEY] if a valid Locale, else DEFAULT_LOCALE; never throws. */
export function readBootLocale(): Locale {
  try {
    const v = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLocale(v) ? v : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}
