import { useNavigate } from 'react-router-dom';
import { useT } from '../../i18n';

export function PageHeader(p: {
  title: string;
  subtitle?: string;
  backTo?: string;
  right?: React.ReactNode;
}): React.JSX.Element {
  const { t } = useT();
  const navigate = useNavigate();
  return (
    <header>
      {p.backTo && (
        <button type="button" aria-label={t('common.back')} onClick={() => navigate(p.backTo!)}>
          ‹ {t('common.back')}
        </button>
      )}
      <h1>{p.title}</h1>
      {p.subtitle && <p>{p.subtitle}</p>}
      {p.right}
    </header>
  );
}
