export type Locale = 'tr' | 'en';
export const LOCALES: readonly Locale[] = ['tr', 'en'];
export const DEFAULT_LOCALE: Locale = 'tr';
export const LOCALE_TAGS: Record<Locale, string> = { tr: 'tr-TR', en: 'en-US' }; // BCP-47 tags used with Intl
export function isLocale(x: unknown): x is Locale {
  return x === 'tr' || x === 'en';
}
