import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRepoQuery } from '../../data';
import type { ExerciseSummary } from '../../data';
import { dayLabel } from '../../domain/dates';
import { dayTitle, formatDateShort, formatKg, muscleGroupLabel, normalizeForSearch } from '../../domain/format';
import { useT } from '../../i18n';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { ExerciseIcon } from '../exercises/ExerciseIcon';
import type { LastTop } from './progressGroups';
import { groupByDays, groupByMuscle, lastTopAndTrend } from './progressGroups';
import styles from './progress.module.css';

type View = 'days' | 'muscles';
const VIEW_KEY = 'overload.progressView';

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'muscles' ? 'muscles' : 'days';
  } catch {
    return 'days';
  }
}

const TREND_ARROW = { up: '↑', same: '→', down: '↓' } as const;

export function ProgressScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const [query, setQuery] = useState('');
  const [view, setViewState] = useState<View>(readView);
  const { data } = useRepoQuery(async (r) => {
    const [summaries, program] = await Promise.all([r.getExerciseSummaries(), r.getProgram()]);
    const tops: Record<string, LastTop | null> = {};
    await Promise.all(
      summaries
        .filter((s) => s.sessionCount > 0)
        .map(async (s) => {
          tops[s.exercise.id] = lastTopAndTrend(await r.getExerciseHistory(s.exercise.id));
        }),
    );
    return { summaries, program, tops };
  }, []);

  function setView(v: View) {
    setViewState(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  }

  const filtered = useMemo(() => {
    const q = normalizeForSearch(query);
    const list = data?.summaries ?? [];
    return q ? list.filter((s) => normalizeForSearch(s.exercise.name).includes(q)) : list;
  }, [data, query]);

  const daySections = useMemo(
    () => (data ? groupByDays(data.program, filtered) : []),
    [data, filtered],
  );
  const muscleSections = useMemo(() => groupByMuscle(filtered), [filtered]);

  function renderRow(s: ExerciseSummary, key: string) {
    const top = data?.tops[s.exercise.id] ?? null;
    return (
      <div key={key} className={`list-item ${top ? '' : styles.never}`}>
        <Link to={`/progress/${s.exercise.id}`} className={styles.rowLink}>
          <div className={styles.rowTop}>
            <span className={styles.rowIcon}>
              <ExerciseIcon group={s.exercise.muscleGroup} size={24} />
            </span>
            <span className={styles.rowMain}>
              <span className={styles.name}>{s.exercise.name}</span>
              <span className="muted small">
                {top
                  ? t('progress.row.last', {
                      kg: formatKg(top.weightKg, locale),
                      reps: top.reps,
                      date: formatDateShort(top.date, locale),
                    })
                  : t('progress.row.none')}
              </span>
            </span>
            {top?.trend && (
              <span
                className={`${styles.trend} ${styles[`trend_${top.trend}`]}`}
                role="img"
                aria-label={t(`progress.trend.${top.trend}`)}
              >
                {TREND_ARROW[top.trend]}
              </span>
            )}
          </div>
        </Link>
      </div>
    );
  }

  const empty = data && (view === 'days' ? daySections.length === 0 : muscleSections.length === 0);

  return (
    <>
      <PageHeader title={t('progress.title')} />
      <div className="screen stack">
        <SegmentedControl<View>
          ariaLabel={t('progress.view.aria')}
          value={view}
          onChange={setView}
          options={[
            { value: 'days', label: t('progress.view.days') },
            { value: 'muscles', label: t('progress.view.muscles') },
          ]}
        />
        <input
          className="input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('progress.search.placeholder')}
          aria-label={t('progress.search.aria')}
        />
        {empty && <EmptyState title={t(query ? 'progress.noResults' : 'progress.noExercises')} />}
        {view === 'days'
          ? daySections.map((sec) => (
              <section key={sec.day?.id ?? 'other'}>
                <h2 className={styles.sectionHeader}>
                  {sec.day
                    ? `${dayLabel(sec.day.id, 'long', locale)} · ${dayTitle(sec.day, locale)}`
                    : t('progress.section.other')}
                </h2>
                <div className="list">{sec.items.map((s) => renderRow(s, `${sec.day?.id}-${s.exercise.id}`))}</div>
              </section>
            ))
          : muscleSections.map((sec) => (
              <section key={sec.group}>
                <h2 className={styles.sectionHeader}>{muscleGroupLabel(sec.group, locale)}</h2>
                <div className="list">{sec.items.map((s) => renderRow(s, s.exercise.id))}</div>
              </section>
            ))}
      </div>
    </>
  );
}
