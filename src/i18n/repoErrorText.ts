import { RepoError } from '../data/repository';
import type { TFunction } from './types';

// Phase 0 stub: package D owns and may refine this.
export function repoErrorText(t: TFunction, e: unknown): string {
  if (e instanceof RepoError) {
    switch (e.code) {
      case 'NOT_FOUND':
        return t('common.error.notFound');
      case 'ACTIVE_SESSION_EXISTS':
        return t('common.error.activeSession');
      case 'INVALID_BACKUP':
        return t('common.error.invalidBackup');
      case 'STORAGE':
        return e.message === 'QUOTA_EXCEEDED' ? t('common.error.quota') : t('common.error.storage');
      case 'VALIDATION':
        if (e.message === 'NAME_BLANK') return t('common.error.nameBlank');
        if (e.message === 'NAME_DUPLICATE') return t('common.error.nameDuplicate');
        if (e.message === 'INVALID_REST_SECONDS') return t('common.error.invalidRest');
        if (e.message.includes('ALTERNATIVE')) return t('common.error.invalidAlternatives');
        if (['INVALID_TARGETS', 'INVALID_LANGUAGE', 'INVALID_INCREMENT', 'INVALID_EQUIPMENT', 'INVALID_FAMILY'].includes(e.message)) {
          return t('common.error.invalidInput');
        }
        return t('common.error.generic');
    }
  }
  return t('common.error.generic');
}
