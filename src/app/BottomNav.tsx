import { Link, useLocation } from 'react-router-dom';
import { useRepoQuery } from '../data';
import { useT, type TranslationKey } from '../i18n';
import styles from './BottomNav.module.css';

interface Tab {
  segment: string;
  to: string;
  labelKey: TranslationKey;
  icon: React.ReactNode;
}

const TABS: Tab[] = [
  {
    segment: 'today',
    to: '/today',
    labelKey: 'nav.today',
    icon: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 11h18" />
      </>
    ),
  },
  {
    segment: 'program',
    to: '/program',
    labelKey: 'nav.program',
    icon: (
      <>
        <path d="M8 6h13M8 12h13M8 18h13" />
        <path d="M3 6h.01M3 12h.01M3 18h.01" />
      </>
    ),
  },
  {
    segment: 'progress',
    to: '/progress',
    labelKey: 'nav.progress',
    icon: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  },
  {
    segment: 'history',
    to: '/history',
    labelKey: 'nav.history',
    icon: (
      <>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5M12 7v5l3 2" />
      </>
    ),
  },
  {
    segment: 'settings',
    to: '/settings',
    labelKey: 'nav.settings',
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </>
    ),
  },
];

/** `/workout/:id` belongs to the Today tab. */
function activeSegment(pathname: string): string {
  const first = pathname.split('/')[1] ?? '';
  return first === 'workout' ? 'today' : first;
}

export function BottomNav(): React.JSX.Element {
  const { t } = useT();
  const { pathname } = useLocation();
  const active = activeSegment(pathname);
  const { data: activeSession } = useRepoQuery((r) => r.getActiveSession(), []);

  return (
    <nav className={`bottom-nav ${styles.nav}`} aria-label={t('nav.ariaLabel')}>
      {TABS.map((tab) => {
        const isActive = tab.segment === active;
        return (
          <Link
            key={tab.segment}
            to={tab.to}
            className={`${styles.tab} ${isActive ? styles.tabActive : ''}`}
            aria-current={isActive ? 'page' : undefined}
          >
            <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
              {tab.icon}
            </svg>
            <span className={styles.label}>{t(tab.labelKey)}</span>
            {tab.segment === 'today' && activeSession && (
              <span className={styles.dot} role="img" aria-label={t('nav.activeWorkout')} />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
