import type { Messages } from '../messages';
import type { pwa as tr } from '../tr/pwa';
export const pwa: Messages<typeof tr> = {
  'pwa.loading': 'Loading…',
  'pwa.bootError.title': 'Could not open your data',
  'pwa.bootError.retry': 'Try again',
  'pwa.errorBoundary.title': 'Something went wrong',
  'pwa.errorBoundary.reload': 'Reload',
  'pwa.install.title': 'Install the app',
  'pwa.install.ios.before': ': in Safari, tap the ',
  'pwa.install.ios.share': 'Share',
  'pwa.install.ios.middle': ' icon, then choose ',
  'pwa.install.ios.addToHome': 'Add to Home Screen',
  'pwa.install.ios.after': '.',
  'pwa.install.ios.note':
    'Note: data you enter in Safari does not carry over to the home screen app; do not log workouts before installing.',
  'pwa.install.button': 'Install',
  'pwa.update.available': 'New version available',
  'pwa.update.button': 'Update',
  'pwa.backupReminder': 'More than 7 days since your last backup. Export your data to keep it safe.',
  'pwa.backupReminder.never': "You haven't backed up yet. Export your data to keep it safe.",
  'pwa.backupReminder.action': 'Back up',
  'pwa.backupReminder.dismiss': 'Dismiss',
};
