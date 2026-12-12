import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { useRepoQuery } from '../../data';
import { dayLabel } from '../../domain/dates';
import { dayTitle } from '../../domain/format';
import { useT } from '../../i18n';

export function ProgramScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const { data } = useRepoQuery((r) => r.getProgram(), []);

  return (
    <div>
      <PageHeader title={t('program.title')} />
      <div className="screen">
        <div className="list">
          {(data ?? []).map((d) => (
            <Link
              key={d.id}
              to={`/program/${d.id}`}
              className="list-item"
              style={{ color: 'inherit', textDecoration: 'none' }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{dayLabel(d.id, 'long', locale)}</div>
                <div className="muted small">{dayTitle(d, locale)}</div>
              </div>
              {(!d.isRest || d.title.trim() !== '') && (
                <div className="muted small">
                  {d.isRest
                    ? t('domain.restDay')
                    : t('common.exerciseCount', { count: d.items.length })}
                </div>
              )}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
