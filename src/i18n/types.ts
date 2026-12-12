import type { tr } from './tr';
export type TranslationKey = keyof typeof tr; // 'workout.start', 'domain.day.mon.short', ...
export type TParams = Record<string, string | number>;
export type TFunction = (key: TranslationKey, params?: TParams) => string;
/** A translatable message returned by pure domain code (never a final string). The UI renders t(ref.key, ref.params). */
export interface MessageRef {
  key: TranslationKey;
  params?: TParams;
}
