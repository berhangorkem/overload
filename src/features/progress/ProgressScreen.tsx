import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRepoQuery } from '../../data';
import type { ExerciseSummary } from '../../data';
import { dayLabel } from '../../domain/dates';
import { dayTitle, formatDateShort, formatKg, muscleGroupLabel, normalizeForSearch } from '../../domain/format';
import { exerciseLabel } from '../../domain/variants';
import { useT } from '../../i18n';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { ExerciseIcon } from '../exercises/ExerciseIcon';
import type { FamilyRow, LastTop } from './progressGroups';
import {
  daySectionKey, groupByDays, groupByMuscle, groupFamilies, isSectionOpen, variantLabel, lastTopAndTrend, parseOpenSet, serializeOpenSet, toggleOpen,
} from './progressGroups';
import styles from './progress.module.css';

type View = 'days' | 'muscles';
const VIEW_KEY = 'overload.progressView';

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'days' ? 'days' : 'muscles';
  } catch {
    return 'muscles';
  }
}

const openKey = (v: View) => `overload.progressOpen.${v}`;

function readOpen(v: View): Set<string> {
  try {
    return parseOpenSet(localStorage.getItem(openKey(v)));
  } catch {
    return new Set();
  }
}

const TREND_ARROW = { up: '↑', same: '→', down: '↓' } as const;

export function ProgressScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const [query, setQuery] = useState('');
  const [view, setViewState] = useState<View>(readView);
  const [openByView, setOpenByView] = useState<Record<View, Set<string>>>(() => ({
    days: readOpen('days'),
    muscles: readOpen('muscles'),
  }));
  const searching = query.trim() !== '';
  const [openFamilies, setOpenFamilies] = useState<Set<string>>(new Set());

  function toggle(key: string) {
    if (searching) return;
    const next = toggleOpen(openByView[view], key);
    setOpenByView((o) => ({ ...o, [view]: next }));
    try {
      localStorage.setItem(openKey(view), serializeOpenSet(next));
    } catch {
      /* ignore */
    }
  }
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
    if (!q) return list;
    const all = list.map((s) => s.exercise);
    return list.filter((s) => {
      const l = exerciseLabel(s.exercise, all);
      return normalizeForSearch(`${l.name} ${l.equipment ?? ''}`).includes(q);
    });
  }, [data, query]);

  const allExercises = useMemo(() => (data?.summaries ?? []).map((s) => s.exercise), [data]);

  const daySections = useMemo(
    () => (data ? groupByDays(data.program, filtered) : []),
    [data, filtered],
  );
  const muscleSections = useMemo(() => groupByMuscle(filtered), [filtered]);

  function renderRow(s: ExerciseSummary, key: string) {
    const top = data?.tops[s.exercise.id] ?? null;
    const label = exerciseLabel(s.exercise, allExercises);
    return (
      <div key={key} className={`list-item ${top ? '' : styles.never}`}>
        <Link to={`/progress/${s.exercise.id}`} className={styles.rowLink}>
          <div className={styles.rowTop}>
            <span className={styles.rowIcon}>
              <ExerciseIcon group={s.exercise.muscleGroup} exercise={s.exercise} size={32} />
            </span>
            <span className={styles.rowMain}>
              <span className={styles.name}>
                {label.name}
                {label.equipment && <span className={`muted ${styles.equip}`}> · {label.equipment}</span>}
              </span>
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

  const allByGroup = (group: string) => (data?.summaries ?? []).filter((s) => s.exercise.muscleGroup === group);

  function renderFamily(f: FamilyRow, key: string, sectionKey: string) {
    if (!f.multi) return renderRow(f.items[0], key);
    const lead = f.lead;
    const top = data?.tops[lead.exercise.id] ?? null;
    const label = exerciseLabel(lead.exercise, allExercises);
    const open = searching || openFamilies.has(`${sectionKey}:${f.key}`);
    const panelId = `prog-fam-${sectionKey}-${f.key}`;
    return (
      <div key={key} className={`list-item ${styles.family}`}>
        <button
          type="button"
          className={`${styles.rowLink} ${styles.famButton} ${top ? '' : styles.neverText}`}
          aria-expanded={open}
          aria-controls={panelId}
          aria-disabled={searching || undefined}
          onClick={() => {
            if (searching) return;
            setOpenFamilies((o) => toggleOpen(o, `${sectionKey}:${f.key}`));
          }}
        >
          <div className={styles.rowTop}>
            <span className={styles.rowIcon}>
              <ExerciseIcon group={lead.exercise.muscleGroup} exercise={lead.exercise} size={32} />
            </span>
            <span className={styles.rowMain}>
              <span className={styles.name}>{f.title}</span>
              <span className="muted small">
                {top
                  ? `${t('progress.row.last', {
                      kg: formatKg(top.weightKg, locale),
                      reps: top.reps,
                      date: formatDateShort(top.date, locale),
                    })}${label.equipment ? ` · ${label.equipment}` : ''}`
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
            <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} aria-hidden="true">›</span>
          </div>
        </button>
        <div id={panelId} className={styles.subList} hidden={!open}>
          {open &&
            f.items.map((s) => {
              const st = data?.tops[s.exercise.id] ?? null;
              const l = exerciseLabel(s.exercise, allExercises);
              return (
                <Link
                  key={s.exercise.id}
                  to={`/progress/${s.exercise.id}`}
                  className={`${styles.subRow} ${st ? '' : styles.subNever}`}
                >
                  <span className={styles.rowIcon}>
                    <ExerciseIcon group={s.exercise.muscleGroup} exercise={s.exercise} size={28} />
                  </span>
                  <span className={styles.rowMain}>
                    {(() => {
                      const vl = variantLabel(f, s, l.equipment);
                      return (
                        <span className={styles.name}>
                          {vl.name ?? vl.equipment}
                          {vl.name && vl.equipment && <span className={`muted ${styles.equip}`}> · {vl.equipment}</span>}
                        </span>
                      );
                    })()}
                    <span className="muted small">
                      {st
                        ? t('progress.row.last', {
                            kg: formatKg(st.weightKg, locale),
                            reps: st.reps,
                            date: formatDateShort(st.date, locale),
                          })
                        : t('progress.row.none')}
                    </span>
                  </span>
                  {st?.trend && (
                    <span
                      className={`${styles.trend} ${styles[`trend_${st.trend}`]}`}
                      role="img"
                      aria-label={t(`progress.trend.${st.trend}`)}
                    >
                      {TREND_ARROW[st.trend]}
                    </span>
                  )}
                </Link>
              );
            })}
        </div>
      </div>
    );
  }

  function renderSection(
    key: string,
    icon: React.ReactNode,
    title: string,
    items: ExerciseSummary[],
    families?: FamilyRow[],
  ) {
    const open = isSectionOpen(key, openByView[view], searching);
    const panelId = `prog-${view}-${key}`;
    return (
      <section key={key} className={`card ${styles.accordion}`}>
        <button
          type="button"
          className={styles.accHeader}
          aria-expanded={open}
          aria-controls={panelId}
          aria-disabled={searching || undefined}
          onClick={() => toggle(key)}
        >
          {icon}
          <span className={styles.accTitle}>{title}</span>
          <span className={`muted small ${styles.accCount}`}>{t('common.exerciseCount', { count: families ? families.length : items.length })}</span>
          <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} aria-hidden="true">›</span>
        </button>
        <div id={panelId} className={`list ${styles.accBody}`} hidden={!open}>
          {open &&
            (families
              ? families.map((f) => renderFamily(f, `${key}-${f.key}`, key))
              : items.map((s) => renderRow(s, `${key}-${s.exercise.id}`)))}
        </div>
      </section>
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
          ? daySections.map((sec) =>
              renderSection(
                daySectionKey(sec),
                sec.day ? (
                  <span className={styles.accDay}>{dayLabel(sec.day.id, 'short', locale)}</span>
                ) : null,
                sec.day ? dayTitle(sec.day, locale) : t('progress.section.other'),
                sec.items,
              ),
            )
          : muscleSections.map((sec) =>
              renderSection(
                sec.group,
                <span className={styles.rowIcon}>
                  <ExerciseIcon group={sec.group} size={24} />
                </span>,
                muscleGroupLabel(sec.group, locale),
                sec.items,
                groupFamilies(sec.items, allByGroup(sec.group)),
              ),
            )}
      </div>
    </>
  );
}
