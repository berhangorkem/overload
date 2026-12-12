import type { Message } from '../messages';
export const pwa = {
  'pwa.loading': 'Yükleniyor…',
  'pwa.bootError.title': 'Veriler açılamadı',
  'pwa.bootError.retry': 'Yeniden dene',
  'pwa.errorBoundary.title': 'Bir şeyler ters gitti',
  'pwa.errorBoundary.reload': 'Yenile',
  'pwa.install.title': 'Uygulamayı yükle',
  'pwa.install.ios.before': ': Safari\'de ',
  'pwa.install.ios.share': 'Paylaş',
  'pwa.install.ios.middle': ' simgesine dokun, ardından ',
  'pwa.install.ios.addToHome': 'Ana Ekrana Ekle',
  'pwa.install.ios.after': '\'yi seç.',
  'pwa.install.ios.note':
    'Not: Safari\'de girdiğin veriler ana ekran uygulamasına taşınmaz; yüklemeden önce antrenman girme.',
  'pwa.install.button': 'Yükle',
  'pwa.update.available': 'Yeni sürüm hazır',
  'pwa.update.button': 'Güncelle',
  'pwa.backupReminder': 'Son yedeğin üzerinden 7 günden fazla geçti. Verilerini korumak için dışa aktar.',
  'pwa.backupReminder.never': 'Henüz yedek almadın. Verilerini korumak için dışa aktar.',
  'pwa.backupReminder.action': 'Yedekle',
  'pwa.backupReminder.dismiss': 'Gizle',
} as const satisfies Record<`pwa.${string}`, Message>;
