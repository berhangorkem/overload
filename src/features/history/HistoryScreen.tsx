import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRepoQuery } from '../../data';
import type { WorkoutSession } from '../../data';
import { sessionStats } from '../../domain/calc';
import { formatDate, formatMonthYear, formatNumber, sessionTitle } from '../../domain/format';
import { useT } from '../../i18n';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import styles from './history.module.css';

const PAGE = 30;

export function HistoryScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const navigate = useNavigate();
  const [pages, setPages] = useState(1);
  const { data } = useRepoQuery((r) => r.listSessions({ limit: pages * PAGE, offset: 0 }), [pages]);

  const sessions = data ?? [];
  const hasMore = sessions.length >= pages * PAGE;

  const groups: { month: string; items: WorkoutSession[] }[] = [];
  for (const s of sessions) {
    const month = formatMonthYear(s.date, locale);
    const g = groups[groups.length - 1];
    if (g && g.month === month) g.items.push(s);
    else groups.push({ month, items: [s] });
  }

  return (
    <>
      <PageHeader title={t('history.title')} />
      <div className="screen stack">
        {data && sessions.length === 0 && (
          <EmptyState
            title={t('history.empty.title')}
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('/today')}>
                {t('history.empty.action')}
              </button>
            }
          />
        )}
        {groups.map((g) => (
          <section key={g.month}>
            <h2 className={styles.monthHeader}>{g.month}</h2>
            <div className="list">
              {g.items.map((s) => {
                const st = sessionStats(s);
                return (
                  <div key={s.id} className="list-item">
                    <Link to={`/history/${s.id}`} className={styles.rowLink}>
                      <div className={styles.rowTop}>
                        <span className={styles.title}>{sessionTitle(s, locale)}</span>
                        <span className="muted small">{formatDate(s.date, locale)}</span>
                      </div>
                      <div className="muted small">
                        {[
                          t('common.exerciseCount', { count: st.exerciseCount }),
                          t('common.setCount', { count: st.setCount }),
                          t('history.row.volume', { value: formatNumber(st.volumeKg, locale) }),
                        ].join(' · ')}
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        {hasMore && (
          <button type="button" className="btn btn-secondary btn-block" onClick={() => setPages((p) => p + 1)}>
            {t('history.more')}
          </button>
        )}
      </div>
    </>
  );
}
