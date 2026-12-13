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
    const [settings, sessions] = await Promise.all([r.getSettings(), r.listSessions()]);
    const oldest = sessions.reduce<number>((min, s) => {
      const ts = Date.parse(s.startedAt);
      return Number.isNaN(ts) ? min : Math.min(min, ts);
    }, Infinity);
    return { lastExportAt: settings.lastExportAt, count: sessions.length, oldest };
  }, []);

  if (!data || dismissed || data.count === 0 || pathname.startsWith('/settings') || pathname.startsWith('/workout')) return null;
  const last = data.lastExportAt ? Date.parse(data.lastExportAt) : NaN;
  const hasBackup = !Number.isNaN(last);
  let messageKey: 'pwa.backupReminder' | 'pwa.backupReminder.never';
  if (hasBackup) {
    if (Date.now() - last <= WEEK_MS) return null;
    messageKey = 'pwa.backupReminder';
  } else {
    if (!(data.count >= 3 || Date.now() - data.oldest >= WEEK_MS)) return null;
    messageKey = 'pwa.backupReminder.never';
  }

  return (
    <div className={styles.banner} role="status">
      <p className={styles.bannerText}>{t(messageKey)}</p>
      <Link to="/settings" className={`btn btn-secondary ${styles.bannerBtn}`}>
        {t('pwa.backupReminder.action')}
      </Link>
      <button
        type="button"
        className="btn btn-ghost btn-icon"
        aria-label={t('pwa.backupReminder.dismiss')}
        onClick={() => setDismissed(true)}
      >
        ×
      </button>
    </div>
  );
}
