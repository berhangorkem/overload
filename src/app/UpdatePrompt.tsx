import { useRegisterSW } from 'virtual:pwa-register/react';
import { useT } from '../i18n';
import styles from './AppLayout.module.css';

export function UpdatePrompt(): React.JSX.Element | null {
  const { t } = useT();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <div className={styles.update} role="status">
      <span style={{ flex: 1 }}>{t('pwa.update.available')}</span>
      <button type="button" onClick={() => void updateServiceWorker(true)}>
        {t('pwa.update.button')}
      </button>
    </div>
  );
}
