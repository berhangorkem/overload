import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useRepoQuery } from '../data';
import { useT } from '../i18n';
import styles from './AppLayout.module.css';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function BackupReminder(): React.JSX.Element | null {
  const { t } = useT();
  const { pathname } = useLocation();
  const [dismissed, setDismissed] = useState(false);
  const { data } = useRepoQuery(async (r) => {
    const [settings, sessions] = await Promise.all([r.getSettings(), r.listSessions({ limit: 1 })]);
    return { lastExportAt: settings.lastExportAt, hasData: sessions.length > 0 };
  }, []);

  if (!data || dismissed || !data.hasData || pathname.startsWith('/settings')) return null;
  const last = data.lastExportAt ? Date.parse(data.lastExportAt) : NaN;
  const stale = Number.isNaN(last) || Date.now() - last > WEEK_MS;
  if (!stale) return null;

  return (
    <div className={styles.banner} role="status">
      <p className={styles.bannerText}>{t('pwa.backupReminder')}</p>
      <Link to="/settings" className="btn btn-secondary">
        {t('pwa.backupReminder.action')}
      </Link>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => setDismissed(true)}
      >
        {t('pwa.backupReminder.dismiss')}
      </button>
    </div>
  );
}
