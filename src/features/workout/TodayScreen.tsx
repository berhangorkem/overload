import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { toast } from '../../components/ui/toast';
import { useRepoQuery, useRepository } from '../../data';
import type { DayKey, Exercise, LastPerformance } from '../../data';
import { ExerciseIcon } from '../exercises/ExerciseIcon';
import { exerciseLabel } from '../../domain/variants';
import { progressionHint } from '../../domain/calc';
import { dayKeyForDate, dayLabel } from '../../domain/dates';
import {
  dayTitle,
  formatDateShort,
  formatKg,
  formatSets,
  formatTime,
  sessionTitle,
} from '../../domain/format';
import { repoErrorText, useT } from '../../i18n';
import { formatTarget } from './workoutHelpers';
import styles from './workout.module.css';

export function TodayScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const repo = useRepository();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<DayKey>(() => dayKeyForDate(new Date()));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [busy, setBusy] = useState(false);

  const active = useRepoQuery((r) => r.getActiveSession(), []);
  const program = useRepoQuery((r) => r.getProgram(), []);
  const exercises = useRepoQuery((r) => r.listExercises(), []);
  const settings = useRepoQuery((r) => r.getSettings(), []);

  useEffect(() => {
    const onVis = (): void => {
      if (document.visibilityState === 'visible') setSelected(dayKeyForDate(new Date()));
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const [otherOpen, setOtherOpen] = useState(false);

  const day = program.data?.find((d) => d.id === selected);
  const items = useMemo(() => (day && !day.isRest ? day.items : []), [day]);
  const idsKey = items.map((i) => i.exerciseId).join(',');
  const lasts = useRepoQuery(
    (r) => (items.length ? r.getLastPerformances(items.map((i) => i.exerciseId)) : Promise.resolve<Record<string, LastPerformance | undefined>>({})),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [idsKey],
  );

  const exById = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const e of exercises.data ?? []) m.set(e.id, e);
    return m;
  }, [exercises.data]);
  const rowLabel = (id: string): { name: string; equipment: string | null } => {
    const ex = exById.get(id);
    return ex ? exerciseLabel(ex, exercises.data ?? []) : { name: '', equipment: null };
  };

  const start = async (dayKey: DayKey | null): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const s = await repo.startSession(dayKey);
      navigate(`/workout/${s.id}`);
    } catch (e) {
      setBusy(false);
      toast(repoErrorText(t, e), { kind: 'error' });
    }
  };

  const discard = async (id: string): Promise<void> => {
    setConfirmDiscard(false);
    try {
      await repo.deleteSession(id);
    } catch (e) {
      toast(repoErrorText(t, e), { kind: 'error' });
    }
  };

  const activeSession = active.data;
  if (active.loading && active.data === undefined) {
    return (
      <div>
        <PageHeader title={t('nav.today')} />
      </div>
    );
  }

  if (activeSession) {
    return (
      <div>
        <PageHeader title={t('nav.today')} />
        <div className="screen stack">
          <section className="card stack" style={{ padding: 'var(--space-4)' }}>
            <div className="muted small">{t('today.inProgress.title')}</div>
            <div style={{ fontWeight: 700, fontSize: 20 }}>{sessionTitle(activeSession, locale)}</div>
            <div className="muted">
              {t('today.inProgress.started', { time: formatTime(activeSession.startedAt, locale) })}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() => navigate(`/workout/${activeSession.id}`)}
            >
              {t('today.inProgress.resume')}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={() => setConfirmDiscard(true)}
            >
              {t('today.inProgress.discard')}
            </button>
          </section>
        </div>
        <ConfirmSheet
          open={confirmDiscard}
          title={t('today.discard.title')}
          message={t('today.discard.message')}
          confirmLabel={t('common.delete')}
          destructive
          onConfirm={() => void discard(activeSession.id)}
          onCancel={() => setConfirmDiscard(false)}
        />
      </div>
    );
  }

  const increment = settings.data?.weightIncrementKg ?? 2.5;

  return (
    <div>
      <PageHeader
        title={dayLabel(selected, 'long', locale)}
        subtitle={day ? dayTitle(day, locale) : undefined}
      />
      <div className="screen stack" style={{ paddingBottom: day?.isRest ? undefined : 96 }}>
        {day?.isRest ? (
          <EmptyState title={t('today.rest.title')} description={t('today.rest.description')} />
        ) : items.length === 0 ? (
          day && <div className="muted">{t('today.emptyDay')}</div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            {items.map((item) => {
              const last = lasts.data?.[item.exerciseId];
              const hint = last
                ? progressionHint(last.sets, item.targetSets, item.repMax, increment)
                : null;
              return (
                <div key={item.id} className={styles.previewItem}>
                  <div className={styles.grow}>
                    <div className={styles.itemName} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ExerciseIcon
                        group={exById.get(item.exerciseId)?.muscleGroup ?? 'other'}
                        exercise={exById.get(item.exerciseId)}
                        size={32}
                      />
                      <span
                        style={{
                          minWidth: 0,
                          overflow: 'hidden',
                          display: '-webkit-box',
                          WebkitBoxOrient: 'vertical',
                          WebkitLineClamp: 2,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {rowLabel(item.exerciseId).name}
                      </span>
                    </div>
                    <div className="muted small">
                      {[rowLabel(item.exerciseId).equipment, formatTarget(item)].filter(Boolean).join(' · ')}
                    </div>
                    {last && last.sets.length > 0 && (
                      <div className="muted small">
                        {t('today.lastLine', {
                          sets: formatSets(last.sets, locale),
                          date: formatDateShort(last.date, locale),
                        })}
                      </div>
                    )}
                  </div>
                  {hint && (
                    <span className="badge badge-accent">
                      {t('today.hint', { kg: formatKg(hint.suggestedKg, locale) })}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className={styles.secondaryActions}>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            disabled={busy}
            onClick={() => setOtherOpen(true)}
          >
            {t('today.otherDay')}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            disabled={busy}
            onClick={() => void start(null)}
          >
            {t('today.scratch')}
          </button>
        </div>
      </div>
      {!day?.isRest && (
        <div className={styles.footerBar}>
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            disabled={busy || !day}
            onClick={() => void start(selected)}
          >
            {t('today.start')}
          </button>
        </div>
      )}
      <BottomSheet open={otherOpen} title={t('today.otherDay')} onClose={() => setOtherOpen(false)}>
        <div className={styles.sheetList}>
          {(program.data ?? [])
            .filter((d) => !d.isRest)
            .map((d) => (
              <button
                key={d.id}
                type="button"
                className="btn btn-secondary btn-block"
                style={{ justifyContent: 'space-between', textAlign: 'left' }}
                disabled={busy}
                onClick={() => {
                  setOtherOpen(false);
                  void start(d.id);
                }}
              >
                <span>
                  {dayLabel(d.id, 'long', locale)} · {dayTitle(d, locale)}
                </span>
                <span className="muted small">
                  {t('common.exerciseCount', { count: d.items.length })}
                </span>
              </button>
            ))}
        </div>
      </BottomSheet>
    </div>
  );
}
