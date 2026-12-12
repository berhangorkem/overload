import { useSyncExternalStore } from 'react';
import { useT } from '../i18n';
import { applyUpdate, getNeedRefresh, subscribeNeedRefresh } from './sw';
import styles from './AppLayout.module.css';

export function UpdatePrompt(): React.JSX.Element | null {
  const { t } = useT();
  const needRefresh = useSyncExternalStore(subscribeNeedRefresh, getNeedRefresh, getNeedRefresh);

  if (!needRefresh) return null;
  return (
    <div className={styles.update} role="status">
      <span style={{ flex: 1 }}>{t('pwa.update.available')}</span>
      <button type="button" onClick={applyUpdate}>
        {t('pwa.update.button')}
      </button>
    </div>
  );
}
