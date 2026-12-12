import { useEffect, useState } from 'react';
import { useRepository, useRepoQuery } from '../data';
import { useT } from '../i18n';
import styles from './AppLayout.module.css';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

const DISMISS_KEY = 'overload.installHintDismissed';

function isIOS(): boolean {
  if (/Android/.test(navigator.userAgent)) return false;
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

// Kept outside the DB so wipeAll() does not bring the hint back.
function dismissedLocally(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) !== null;
  } catch {
    return false;
  }
}

function isStandalone(): boolean {
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

function ShareIcon(): React.JSX.Element {
  return (
    <svg className={styles.shareIcon} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M6 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" />
    </svg>
  );
}

export function InstallHint(): React.JSX.Element | null {
  const { t } = useT();
  const repo = useRepository();
  const { data: settings } = useRepoQuery((r) => r.getSettings(), []);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!settings || settings.installHintDismissedAt !== null || dismissedLocally() || hidden || isStandalone()) {
    return null;
  }

  const ios = isIOS();
  if (!ios && !installEvent) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(DISMISS_KEY, new Date().toISOString());
    } catch {
      /* ignore */
    }
    repo.updateSettings({ installHintDismissedAt: new Date().toISOString() }).catch(() => {});
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    setInstallEvent(null);
  };

  return (
    <div className={styles.hint} role="region" aria-label={t('pwa.install.title')}>
      <p className={styles.hintBody}>
        <strong>{t('pwa.install.title')}</strong>
        {ios ? (
          <>
            {t('pwa.install.ios.before')}
            <strong>{t('pwa.install.ios.share')}</strong> <ShareIcon />
            {t('pwa.install.ios.middle')}
            <strong>{t('pwa.install.ios.addToHome')}</strong>
            {t('pwa.install.ios.after')}
          </>
        ) : null}
      </p>
      {ios && <p className="small muted">{t('pwa.install.ios.note')}</p>}
      <div className={styles.hintActions}>
        {!ios && installEvent && (
          <button type="button" className="btn btn-primary" onClick={() => void install()}>
            {t('pwa.install.button')}
          </button>
        )}
        <button type="button" className="btn btn-secondary" onClick={dismiss}>
          {t('common.ok')}
        </button>
      </div>
    </div>
  );
}
