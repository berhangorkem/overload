import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRepoQuery } from '../../data';
import { formatDateShort, formatKg, muscleGroupLabel, normalizeForSearch } from '../../domain/format';
import { useT } from '../../i18n';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import styles from './progress.module.css';

export function ProgressScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const [query, setQuery] = useState('');
  const { data } = useRepoQuery((r) => r.getExerciseSummaries(), []);

  const rows = useMemo(() => {
    const q = normalizeForSearch(query);
    const list = data ?? [];
    const filtered = q ? list.filter((s) => normalizeForSearch(s.exercise.name).includes(q)) : list;
    // performed first (repo order: lastDate desc), never performed last
    return [...filtered.filter((s) => s.lastDate), ...filtered.filter((s) => !s.lastDate)];
  }, [data, query]);

  return (
    <>
      <PageHeader title={t('progress.title')} />
      <div className="screen stack">
        <input
          className="input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('progress.search.placeholder')}
          aria-label={t('progress.search.aria')}
        />
        {data && rows.length === 0 && (
          <EmptyState title={t(query ? 'progress.noResults' : 'progress.noExercises')} />
        )}
        <div className="list">
          {rows.map((s) => {
            const w = s.records.maxWeight;
            return (
              <div key={s.exercise.id} className="list-item">
                <Link to={`/progress/${s.exercise.id}`} className={styles.rowLink}>
                  <div className={styles.rowTop}>
                    <span className={styles.name}>{s.exercise.name}</span>
                    <span className="muted small">{muscleGroupLabel(s.exercise.muscleGroup, locale)}</span>
                  </div>
                  <div className="muted small">
                    {s.lastDate
                      ? w
                        ? t('progress.row.last', {
                            date: formatDateShort(s.lastDate, locale),
                            kg: formatKg(w.weightKg, locale),
                            reps: w.reps,
                          })
                        : t('progress.row.lastDateOnly', { date: formatDateShort(s.lastDate, locale) })
                      : t('progress.row.none')}
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
