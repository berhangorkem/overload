import type { Message } from '../messages';
export const today = {
  'today.inProgress.title': 'Devam eden antrenman',
  'today.inProgress.started': 'Başlangıç {time}',
  'today.inProgress.resume': 'Devam Et',
  'today.inProgress.discard': 'İptal et',
  'today.discard.title': 'Antrenman silinsin mi?',
  'today.discard.message': 'Girilen tüm setler silinecek.',
  'today.rest.title': 'Bugün dinlenme günü',
  'today.rest.description': 'Başka bir gün seçerek yine de antrenman yapabilirsin.',
  'today.emptyDay': 'Bu günde egzersiz yok. Antrenmanı başlatıp egzersiz ekleyebilirsin.',
  'today.lastLine': 'Son: {sets} · {date}',
  'today.hint': '↑ {kg} kg',
  'today.start': 'Antrenmanı Başlat',
  'today.otherDay': 'Başka günün planı',
  'today.scratch': 'Sıfırdan başla',
} as const satisfies Record<`today.${string}`, Message>;
