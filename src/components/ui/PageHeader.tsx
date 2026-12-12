import { useNavigate } from 'react-router-dom';
import { useT } from '../../i18n';
import styles from './ui.module.css';

export function PageHeader(p: {
  title: string;
  subtitle?: string;
  backTo?: string;
  right?: React.ReactNode;
}): React.JSX.Element {
  const { t } = useT();
  const navigate = useNavigate();
  const backTo = p.backTo;
  return (
    <header className={styles.header}>
      {backTo !== undefined && (
        <button
          type="button"
          className={styles.back}
          aria-label={t('common.back')}
          onClick={() => navigate(backTo)}
        >
          ‹ {t('common.back')}
        </button>
      )}
      <div className={styles.headerText}>
        <h1 className={styles.title}>{p.title}</h1>
        {p.subtitle && <p className={styles.subtitle}>{p.subtitle}</p>}
      </div>
      {p.right && <div className={styles.headerRight}>{p.right}</div>}
    </header>
  );
}
