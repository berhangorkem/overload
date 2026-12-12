import type { Messages } from '../messages';
import type { common as tr } from '../tr/common';
export const common: Messages<typeof tr> = {
  'common.back': 'Back',
  'common.cancel': 'Cancel',
  'common.ok': 'OK',
  'common.save': 'Save',
  'common.delete': 'Delete',
  'common.edit': 'Edit',
  'common.close': 'Close',
  'common.notFound': 'Not found',
  'common.saveFailed': 'Could not save',
  'common.exerciseCount': { one: '{count} exercise', other: '{count} exercises' },
  'common.setCount': { one: '{count} set', other: '{count} sets' },
  'common.volumeKg': '{value} kg volume',
  'common.error.generic': 'Something went wrong.',
  'common.error.notFound': 'Record not found.',
  'common.error.activeSession': 'A workout is already in progress.',
  'common.error.invalidBackup': 'Invalid backup file.',
  'common.error.storage': 'Storage error.',
  'common.error.quota': 'Storage is full.',
  'common.error.nameBlank': 'Name cannot be empty.',
  'common.error.nameDuplicate': 'An exercise with this name already exists.',
};
