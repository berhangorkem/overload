import type { Message } from '../messages';
export const exercises = {
  'exercises.search.placeholder': 'Egzersiz ara…',
  'exercises.search.aria': 'Egzersiz ara',
  'exercises.new': '+ Yeni egzersiz: "{name}"',
  'exercises.chooseGroup': 'Kas grubu seç',
  'exercises.none': 'Egzersiz bulunamadı.',
  'exercises.equipment': 'Ekipman (isteğe bağlı)',
  'exercises.equipment.none': 'Yok',
} as const satisfies Record<`exercises.${string}`, Message>;
