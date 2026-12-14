import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useRepoQuery, useRepository } from '../../data';
import type { ExerciseHistoryPoint, MuscleGroup } from '../../data';
import { computeRecords } from '../../domain/calc';
import { parseLocalDate } from '../../domain/dates';
import {
  formatDate,
  formatDateShort,
  formatKg,
  formatNumber,
  formatSets,
  muscleGroupLabel,
} from '../../domain/format';
import { exerciseLabel } from '../../domain/variants';
import { repoErrorText, useT } from '../../i18n';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { toast } from '../../components/ui/toast';
import { LineChart } from './LineChart';
import type { ChartPoint } from './LineChart';
import { PRList } from './PRList';
import styles from './progress.module.css';

type Metric = 'topWeight' | 'volume';
type Range = '3m' | '6m' | '1y' | 'all';

const MUSCLE_GROUPS: readonly MuscleGroup[] = [
  'chest', 'shoulders', 'back', 'biceps', 'triceps', 'legs', 'abs', 'other',
];
const RANGE_MONTHS: Record<Exclude<Range, 'all'>, number> = { '3m': 3, '6m': 6, '1y': 12 };

export function ExerciseProgressScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const repo = useRepository();
  const { exerciseId = '' } = useParams();
  const { data, loading } = useRepoQuery(
    async (r) => {
      const [exercise, history, all] = await Promise.all([
        r.getExercise(exerciseId),
        r.getExerciseHistory(exerciseId),
        r.listExercises(),
      ]);
      return { exercise, history, all };
    },
    [exerciseId],
  );

  const [metric, setMetric] = useState<Metric>('topWeight');
  const [range, setRange] = useState<Range | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [group, setGroup] = useState<MuscleGroup>('other');

  const exercise = data?.exercise;
  const label = exercise && data ? exerciseLabel(exercise, data.all) : null;
  const fullName = label ? (label.equipment ? `${label.name} · ${label.equipment}` : label.name) : '';
  const history: ExerciseHistoryPoint[] = useMemo(
    () => (data?.history ?? []).filter((h) => h.setCount > 0),
    [data],
  );
  const effectiveRange: Range = range ?? (history.length <= 30 ? 'all' : '6m');

  useEffect(() => {
    if (exercise && editOpen) {
      setName(exercise.name);
      setGroup(exercise.muscleGroup);
    }
    // only when the sheet opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editOpen]);

  const records = useMemo(() => computeRecords(exerciseId, history), [exerciseId, history]);

  const inRange = useMemo(() => {
    if (effectiveRange === 'all') return history;
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - RANGE_MONTHS[effectiveRange]);
    return history.filter((h) => parseLocalDate(h.date).getTime() >= cutoff.getTime());
  }, [history, effectiveRange]);

  const metricValue = (h: ExerciseHistoryPoint): number =>
    metric === 'topWeight' ? h.topWeightKg : h.volumeKg;

  const formatY = (n: number): string =>
    metric === 'volume' ? formatNumber(n, locale, 0) : formatKg(n, locale);

  const points: ChartPoint[] = useMemo(
    () =>
      inRange.map((h) => ({
        x: parseLocalDate(h.date).getTime(),
        y: metricValue(h),
        label: t('progress.tooltip', {
          date: formatDateShort(h.date, locale),
          kg: formatKg(h.topWeightKg, locale),
          reps: h.topWeightReps,
        }),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inRange, metric, locale, t],
  );

  const metricLabel = t(
    metric === 'topWeight' ? 'progress.metric.topWeight' : 'progress.metric.volume',
  );

  async function saveEdit() {
    if (!exercise) return;
    try {
      await repo.updateExercise(exercise.id, { name, muscleGroup: group });
      setEditOpen(false);
    } catch (e) {
      toast(repoErrorText(t, e), { kind: 'error' });
    }
  }

  if (!loading && data && !exercise) {
    return (
      <>
        <PageHeader title={t('common.notFound')} backTo="/progress" />
        <div className="screen">
          <EmptyState
            title={t('common.notFound')}
            action={
              <Link to="/progress" className="btn btn-secondary">
                {t('common.back')}
              </Link>
            }
          />
        </div>
      </>
    );
  }

  const sessionsNewestFirst = [...history].reverse();

  return (
    <>
      <PageHeader
        title={label?.name ?? ''}
        subtitle={
          exercise
            ? [label?.equipment, muscleGroupLabel(exercise.muscleGroup, locale)].filter(Boolean).join(' · ')
            : undefined
        }
        backTo="/progress"
        right={
          exercise ? (
            <button type="button" className="btn btn-ghost" onClick={() => setEditOpen(true)}>
              {t('common.edit')}
            </button>
          ) : undefined
        }
      />
      <div className="screen stack">
        <SegmentedControl<Metric>
          ariaLabel={t('progress.metric.aria')}
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'topWeight', label: t('progress.metric.topWeight') },
            { value: 'volume', label: t('progress.metric.volume') },
          ]}
        />
        <SegmentedControl<Range>
          ariaLabel={t('progress.range.aria')}
          value={effectiveRange}
          onChange={setRange}
          options={[
            { value: '3m', label: t('progress.range.3m') },
            { value: '6m', label: t('progress.range.6m') },
            { value: '1y', label: t('progress.range.1y') },
            { value: 'all', label: t('progress.range.all') },
          ]}
        />

        <div className={`card ${styles.chartCard}`}>
          {history.length === 0 ? (
            <EmptyState title={t('progress.chart.empty')} />
          ) : points.length === 0 ? (
            <EmptyState title={t('progress.chart.emptyRange')} />
          ) : points.length === 1 ? (
            <div className={styles.singleValue}>
              {t('progress.chart.single', {
                date: formatDate(inRange[0].date, locale),
                value: t('progress.unit.kg', { value: formatY(points[0].y) }),
              })}
            </div>
          ) : (
            <LineChart
              points={points}
              formatY={formatY}
              formatX={(ms) => formatDateShort(toLocalDate(ms), locale)}
              ariaLabel={t('progress.chart.aria', { exercise: fullName, metric: metricLabel })}
            />
          )}
        </div>

        <PRList records={records} />

        <section className="card">
          <h2 className={styles.sectionTitle}>{t('progress.history.title')}</h2>
          {sessionsNewestFirst.length === 0 && <div className="muted">{t('progress.history.empty')}</div>}
          {sessionsNewestFirst.map((h) => (
            <Link key={h.sessionId} to={`/history/${h.sessionId}`} className={styles.histRow}>
              <span className={styles.name}>{formatDate(h.date, locale)}</span>
              <span>{formatSets(h.sets, locale)}</span>
              {h.note && <span className="muted small">{h.note}</span>}
            </Link>
          ))}
        </section>
      </div>

      <BottomSheet open={editOpen} title={t('progress.edit.title')} onClose={() => setEditOpen(false)}>
        <div className="stack">
          <label className="stack">
            <span className="muted small">{t('progress.edit.name')}</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="stack">
            <span className="muted small">{t('progress.edit.muscle')}</span>
            <div className={styles.chipRow}>
              {MUSCLE_GROUPS.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`chip ${styles.chip} ${g === group ? 'chip-active' : ''}`}
                  aria-pressed={g === group}
                  onClick={() => setGroup(g)}
                >
                  {muscleGroupLabel(g, locale)}
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn btn-secondary spacer" onClick={() => setEditOpen(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-primary spacer" onClick={saveEdit}>
              {t('common.save')}
            </button>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}

/** epoch ms (local midnight of a LocalDate) → 'YYYY-MM-DD' */
function toLocalDate(ms: number): string {
  const d = new Date(ms);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}
