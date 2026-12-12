import type { Message } from '../messages';
export const nav = {
  'nav.today': 'Bugün',
  'nav.program': 'Program',
  'nav.progress': 'İlerleme',
  'nav.history': 'Geçmiş',
  'nav.settings': 'Ayarlar',
  'nav.ariaLabel': 'Ana gezinme',
  'nav.activeWorkout': 'Devam eden antrenman var',
} as const satisfies Record<`nav.${string}`, Message>;
