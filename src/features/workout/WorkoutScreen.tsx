import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { toast } from '../../components/ui/toast';
import { useRepoQuery, useRepository } from '../../data';
import type {
  Exercise,
  LastPerformance,
  MuscleGroup,
  PersonalRecord,
  SetLog,
  WorkoutSession,
} from '../../data';
import { computeRecords, findNewRecords, progressionHint } from '../../domain/calc';
import { formatDate, formatDuration, sessionTitle } from '../../domain/format';
import {
  addEntry,
  addSet,
  addWarmupSet,
  moveEntry,
  removeEntry,
  removeSet,
  setEntryNote,
  swapEntryExercise,
  updateSet,
} from '../../domain/sessionOps';
import { repoErrorText, useT } from '../../i18n';
import { variantsOf } from '../../domain/variants';
import { updateProgramItem } from '../../domain/programOps';
import { exerciseLabelText } from '../exercises/exerciseSearch';
import { ExercisePicker } from '../exercises/ExercisePicker';
import { ExerciseEntryCard } from './ExerciseEntryCard';
import { FinishSheet } from './FinishSheet';
import { OrderSheet } from './OrderSheet';
import { RestBar } from './RestBar';
import { useRestTimer } from './useRestTimer';
import {
  elapsedMinutes,
  firstOpenEntryId,
  lastBefore,
  neighbourAfterRemoval,
  nextPrefillSetId,
  weightForNewSet,
} from './workoutHelpers';
import styles from './workout.module.css';

export function WorkoutScreen(): React.JSX.Element {
  const { sessionId = '' } = useParams();
  const repo = useRepository();
  const { t, locale } = useT();
  const navigate = useNavigate();

  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [missing, setMissing] = useState(false);
  const sessionRef = useRef<WorkoutSession | null>(null);

  // ---- load once ----
  useEffect(() => {
    let cancelled = false;
    setSession(null);
    setMissing(false);
    sessionRef.current = null;
    repo
      .getSession(sessionId)
      .then((s) => {
        if (cancelled) return;
        if (!s || s.deletedAt) {
          setMissing(true);
          return;
        }
        sessionRef.current = s;
        setSession(s);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [repo, sessionId]);

  // ---- persistence ----
  const persist = useCallback(
    (next: WorkoutSession): void => {
      repo.saveSession(next).catch(() => toast(t('common.saveFailed'), { kind: 'error' }));
    },
    [repo, t],
  );

  const apply = useCallback(
    (fn: (s: WorkoutSession) => WorkoutSession): void => {
      const cur = sessionRef.current;
      if (!cur) return;
      const next = fn(cur);
      if (next === cur) return;
      sessionRef.current = next;
      setSession(next);
      persist(next);
    },
    [persist],
  );

  // ---- queries ----
  const entryIds = session ? [...new Set(session.entries.map((e) => e.exerciseId))] : [];
  const idsKey = entryIds.join(',');
  const refDate = session?.date ?? '';
  const refStarted = session?.startedAt ?? '';
  const isCompleted = session?.status === 'completed';
  const { data: lasts } = useRepoQuery(
    async (r) => {
      const out: Record<string, LastPerformance | undefined> = {};
      if (!entryIds.length) return out;
      if (!isCompleted) return r.getLastPerformances(entryIds, { excludeSessionId: sessionId });
      // editing a completed session: only sessions that happened before it
      for (const id of entryIds) {
        const history = await r.getExerciseHistory(id);
        out[id] = lastBefore(history, { sessionId, date: refDate, startedAt: refStarted });
      }
      return out;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [idsKey, sessionId, isCompleted, refDate, refStarted],
  );
  const { data: settings } = useRepoQuery((r) => r.getSettings(), []);
  const { data: exercises } = useRepoQuery((r) => r.listExercises(), []);
  const exById = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const e of exercises ?? []) m.set(e.id, e);
    return m;
  }, [exercises]);
  const nameOf = (id: string): string => {
    const ex = exById.get(id);
    return ex ? exerciseLabelText(ex, exercises ?? []) : id;
  };
  const cardName = (id: string): string => {
    const ex = exById.get(id);
    if (!ex) return id;
    // the variant chip already shows the equipment
    return ex.equipment && variantsOf(ex, exercises ?? []).length >= 2 ? ex.name : nameOf(id);
  };
  const groupOf = (id: string): MuscleGroup => exById.get(id)?.muscleGroup ?? 'other';

  // ---- clock ----
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // ---- wake lock ----
  const inProgress = session?.status === 'in_progress';
  useEffect(() => {
    if (!inProgress) return;
    let lock: WakeLockSentinel | null = null;
    let released = false;
    const acquire = (): void => {
      if (released || document.visibilityState !== 'visible') return;
      navigator.wakeLock
        ?.request('screen')
        .then((l) => {
          if (released) void l.release().catch(() => undefined);
          else lock = l;
        })
        .catch(() => undefined);
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      released = true;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release().catch(() => undefined);
    };
  }, [inProgress]);

  // ---- ui state ----
  const [addOpen, setAddOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const rest = useRestTimer(sessionId);

  useEffect(() => {
    if (session && currentId === null) setCurrentId(firstOpenEntryId(session.entries));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session === null]);
  const [finishOpen, setFinishOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (missing) {
    return (
      <div className="screen">
        <EmptyState
          title={t('common.notFound')}
          action={
            <Link className="btn btn-secondary" to="/today">
              {t('common.back')}
            </Link>
          }
        />
      </div>
    );
  }
  /** `expected`: exercise ids the program item may currently point to (entry's original / current exercise). */
  const setProgramVariant = async (
    itemId: string | null,
    exerciseId: string,
    expected: string[],
  ): Promise<void> => {
    const dayKey = session?.dayKey;
    if (!itemId || !dayKey) return;
    try {
      const day = await repo.getProgramDay(dayKey);
      const item = day.items.find((i) => i.id === itemId);
      if (!item || !expected.includes(item.exerciseId)) {
        toast(t('workout.variant.programChanged'), { kind: 'error' });
        return;
      }
      await repo.saveProgramDay(updateProgramItem(day, itemId, { exerciseId }));
    } catch (e) {
      toast(repoErrorText(t, e), { kind: 'error' });
    }
  };

  if (!session || !exercises) return <div className="screen" />;

  const completed = session.status === 'completed';
  const minutes = completed
    ? session.finishedAt
      ? elapsedMinutes(session.startedAt, Date.parse(session.finishedAt))
      : null
    : elapsedMinutes(session.startedAt, now);
  const subtitle = [
    formatDate(session.date, locale),
    minutes !== null ? formatDuration(minutes, locale) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const increment = settings?.weightIncrementKg ?? 2.5;

  const onSetUpdate = (entryId: string, setId: string, patch: Partial<SetLog>): void => {
    apply((s) => {
      let next = updateSet(s, entryId, setId, patch);
      if (patch.done === true) rest.start();
      if (patch.done === true && patch.weightKg !== undefined && patch.weightKg !== null) {
        const entry = next.entries.find((e) => e.id === entryId);
        const target = entry ? nextPrefillSetId(entry.sets, setId) : null;
        if (target) next = updateSet(next, entryId, target, { weightKg: patch.weightKg });
      }
      return next;
    });
  };

  const finish = async (note: string): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const withNote: WorkoutSession = { ...(sessionRef.current ?? session), note };
      sessionRef.current = withNote;
      setSession(withNote);
      await repo.saveSession(withNote);
      const done = await repo.finishSession(session.id);
      rest.stop();

      const records: PersonalRecord[] = [];
      for (const exerciseId of new Set(done.entries.map((e) => e.exerciseId))) {
        const history = await repo.getExerciseHistory(exerciseId);
        const idx = history.findIndex((h) => h.sessionId === done.id);
        if (idx < 0) continue;
        const previous = computeRecords(exerciseId, history.slice(0, idx));
        records.push(...findNewRecords(previous, history[idx]).filter((r) => r.kind !== 'maxE1RM'));
      }
      if (records.length > 0) {
        const names = [...new Set(records.map((r) => nameOf(r.exerciseId)))];
        toast(t('workout.newRecord', { names: names.join(', ') }), { kind: 'success' });
      }
      navigate(`/history/${done.id}`, { replace: true });
    } catch (e) {
      setBusy(false);
      toast(repoErrorText(t, e), { kind: 'error' });
    }
  };

  const onHeaderButton = (): void => {
    if (completed) navigate(`/history/${session.id}`);
    else setFinishOpen(true);
  };

  const onAddExercise = (ex: Exercise): void => {
    setAddOpen(false);
    setOrderOpen(false);
    const next = addEntry(sessionRef.current ?? session, ex);
    const added = next.entries[next.entries.length - 1];
    apply(() => next);
    if (added) setCurrentId(added.id);
  };

  const entries = session.entries;
  const found = entries.findIndex((e) => e.id === currentId);
  const idx = found >= 0 ? found : 0;
  const entry = entries[idx];
  const isLast = idx === entries.length - 1;

  return (
    <div>
      <PageHeader
        title={sessionTitle(session, locale)}
        subtitle={subtitle}
        backTo={completed ? `/history/${session.id}` : '/today'}
        right={
          <button type="button" className="btn btn-primary" onClick={onHeaderButton}>
            {completed ? t('common.save') : t('workout.finish')}
          </button>
        }
      />
      <div
        className="screen stack"
        style={{ paddingInline: 8, paddingBottom: rest.active ? 88 : undefined }}
      >
        {entries.length === 0 && (
          <>
            <div className="muted" style={{ textAlign: 'center', padding: '24px 0' }}>
              {t('workout.empty')}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() => setAddOpen(true)}
            >
              {t('workout.addExercise')}
            </button>
          </>
        )}
        {entries.length > 0 && (
          <div className={styles.progressRow}>
            <div className={styles.progressText} aria-live="polite">
              {t('workout.progress', { current: idx + 1, total: entries.length })}
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => setOrderOpen(true)}>
              {t('workout.order')}
            </button>
          </div>
        )}
        {entry && (() => {
          const last = lasts?.[entry.exerciseId];
          const hint = last
            ? progressionHint(last.sets, entry.targetSets, entry.repMax, increment)
            : null;
          const alternatives = (exById.get(entry.exerciseId)?.alternativeIds ?? [])
            .map((id) => exById.get(id))
            .filter((e): e is Exercise => !!e && !entries.some((x) => x.exerciseId === e.id));
          return (
            <ExerciseEntryCard
              key={entry.id}
              entry={entry}
              name={cardName(entry.exerciseId)}
              group={groupOf(entry.exerciseId)}
              exercise={exById.get(entry.exerciseId)}
              allExercises={exercises}
              sessionId={sessionId}
              canUseInProgram={entry.programItemId !== null && session.dayKey !== null}
              alternatives={alternatives}
              excludeIds={entries.map((e) => e.exerciseId)}
              originalName={entry.originalExerciseId ? nameOf(entry.originalExerciseId) : null}
              last={last}
              hint={hint}
              weightStep={increment}
              canMoveUp={idx > 0}
              canMoveDown={!isLast}
              onUpdateSet={(setId, patch) => onSetUpdate(entry.id, setId, patch)}
              onAddSet={() =>
                apply((s) => {
                  const cur = s.entries.find((e) => e.id === entry.id);
                  return addSet(s, entry.id, { weightKg: cur ? weightForNewSet(cur.sets) : null });
                })
              }
              onAddWarmup={() => apply((s) => addWarmupSet(s, entry.id))}
              onRemoveSet={(setId) => apply((s) => removeSet(s, entry.id, setId))}
              onSwap={(ex, useInProgram) => {
                apply((s) => swapEntryExercise(s, entry.id, ex.id));
                if (useInProgram)
                  void setProgramVariant(entry.programItemId, ex.id, [
                    entry.exerciseId,
                    ...(entry.originalExerciseId ? [entry.originalExerciseId] : []),
                  ]);
              }}
              onNote={(note) => apply((s) => setEntryNote(s, entry.id, note))}
              onMove={(dir) => apply((s) => moveEntry(s, entry.id, dir))}
              onRemove={() => {
                setCurrentId(neighbourAfterRemoval(entries, entry.id));
                apply((s) => removeEntry(s, entry.id));
              }}
            />
          );
        })()}
        {entries.length > 0 && (
          <>
        <div className={styles.navRow}>
          <button
            type="button"
            className="btn btn-secondary btn-lg"
            disabled={idx <= 0}
            onClick={() => setCurrentId(entries[idx - 1]?.id ?? null)}
          >
            ‹ {t('workout.prev')}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => (isLast || entries.length === 0 ? onHeaderButton() : setCurrentId(entries[idx + 1].id))}
          >
            {isLast || entries.length === 0
              ? completed
                ? t('common.save')
                : t('workout.finish')
              : `${t('workout.next')} ›`}
          </button>
        </div>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setAddOpen(true)}>
          {t('workout.addExercise')}
        </button>
          </>
        )}
        <RestBar timer={rest} />
      </div>

      <OrderSheet
        open={orderOpen}
        entries={entries}
        currentId={entry?.id ?? null}
        nameOf={nameOf}
        groupOf={groupOf}
        onJump={(id) => {
          setCurrentId(id);
          setOrderOpen(false);
        }}
        onMove={(id, dir) => apply((s) => moveEntry(s, id, dir))}
        onAdd={() => {
          setOrderOpen(false);
          setAddOpen(true);
        }}
        onClose={() => setOrderOpen(false)}
      />
      <ExercisePicker
        open={addOpen}
        title={t('workout.pick.addTitle')}
        excludeIds={entries.map((e) => e.exerciseId)}
        onPick={onAddExercise}
        onClose={() => setAddOpen(false)}
      />
      <FinishSheet
        open={finishOpen}
        session={session}
        busy={busy}
        onConfirm={(note) => void finish(note)}
        onClose={() => setFinishOpen(false)}
      />
    </div>
  );
}
