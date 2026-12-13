import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRepoQuery } from '../../data';
import { sessionStats } from '../../domain/calc';
import { dayLabel, isoWeekStart, todayLocal } from '../../domain/dates';
import { formatDateShort, formatDuration, sessionTitle } from '../../domain/format';
import { useT } from '../../i18n';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import styles from './history.module.css';
import { groupByWeek, weekAdherence, weekRangeText } from './weeks';

const WEEKS_PER_PAGE = 8;

export function HistoryScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const navigate = useNavigate();
  const [shown, setShown] = useState(WEEKS_PER_PAGE);
  const { data } = useRepoQuery(async (r) => {
    const [sessions, program] = await Promise.all([r.listSessions(), r.getProgram()]);
    return { sessions, program };
  }, []);

  const weeks = data ? groupByWeek(data.sessions) : [];
  const today = todayLocal(new Date());
  const currentWeek = isoWeekStart(today);

  return (
    <>
      <PageHeader title={t('history.title')} />
      <div className="screen stack">
        {data && weeks.length === 0 && (
          <EmptyState
            title={t('history.empty.title')}
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('/today')}>
                {t('history.empty.action')}
              </button>
            }
          />
        )}
        {data &&
          weeks.slice(0, shown).map((w) => {
            const adh = weekAdherence(w, data.program, today);
            return (
              <section key={w.weekStart} className="card stack">
                <div className={styles.weekHead}>
                  <span className={styles.title}>
                    {weekRangeText(w.weekStart, (d) => formatDateShort(d, locale))}
                  </span>
                  {w.weekStart === currentWeek && (
                    <span className="badge badge-accent">{t('history.week.current')}</span>
                  )}
                </div>
                <div className="muted small">
                  {t('history.week.adherence', { done: adh.done, total: adh.total })}
                </div>
                <div className={styles.adherence}>
                  {adh.days.map((d) => (
                    <div key={d.key} className={`${styles.adhDay} ${styles[`adh_${d.status}`]}`}>
                      <span className="small">{dayLabel(d.key, 'short', locale)}</span>
                      <span
                        className={styles.adhMark}
                        role="img"
                        aria-label={t(`history.week.${d.status}`)}
                      >
                        {d.status === 'done' ? '✓' : d.status === 'missed' ? '–' : '·'}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="list">
                  {w.sessions.map((s) => {
                    const st = sessionStats(s);
                    const meta = [
                      st.durationMin !== null ? formatDuration(st.durationMin, locale) : null,
                      t('common.setCount', { count: st.setCount }),
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <div key={s.id} className="list-item">
                        <Link to={`/history/${s.id}`} className={styles.rowLink}>
                          <div className={styles.rowTop}>
                            <span className={styles.title}>
                              {s.dayKey
                                ? [
                                    t('history.row.plan', { day: dayLabel(s.dayKey, 'short', locale) }),
                                    s.title,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')
                                : sessionTitle(s, locale)}
                            </span>
                            <span className="muted small">{formatDateShort(s.date, locale)}</span>
                          </div>
                          <div className="muted small">{meta}</div>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        {weeks.length > shown && (
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => setShown((n) => n + WEEKS_PER_PAGE)}
          >
            {t('history.more')}
          </button>
        )}
      </div>
    </>
  );
}
