import type { Message } from '../messages';
export const history = {
  'history.title': 'Geçmiş',
  'history.more': 'Daha fazla',
  'history.empty.title': 'Henüz antrenman yok',
  'history.empty.action': 'Antrenmana başla',
  'history.row.volume': '{value} kg',
  'history.stat.duration': 'Süre',
  'history.stat.sets': 'Set',
  'history.stat.volume': 'Hacim (kg)',
  'history.detail.note': 'Antrenman notu',
  'history.detail.swappedFrom': '(yerine: {name})',
  'history.detail.skipped': 'Atlandı',
  'history.detail.setLine': '{n}. {kg} kg × {reps}',
  'history.detail.e1rm': 'Tahmini 1TM: {value} kg',
  'history.delete.title': 'Bu antrenman silinsin mi?',
  'history.delete.message': 'Bu işlem geri alınamaz.',
} as const satisfies Record<`history.${string}`, Message>;
