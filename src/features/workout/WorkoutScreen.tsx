import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { toast } from '../../components/ui/toast';
import { useRepoQuery, useRepository } from '../../data';
import type {
  Exercise,
  LastPerformance,
  PersonalRecord,
  SetLog,
  WorkoutSession,
} from '../../data';
import { computeRecords, findNewRecords, progressionHint } from '../../domain/calc';
import { formatDate, formatDuration, sessionTitle } from '../../domain/format';
import {
  addEntry,
  addSet,
  moveEntry,
  removeEntry,
  removeSet,
  setEntryNote,
  swapEntryExercise,
  updateSet,
} from '../../domain/sessionOps';
import { repoErrorText, useT } from '../../i18n';
import { ExercisePicker } from '../exercises/ExercisePicker';
import { ExerciseEntryCard } from './ExerciseEntryCard';
import { FinishSheet } from './FinishSheet';
import { elapsedMinutes, nextPrefillSetId, weightForNewSet } from './workoutHelpers';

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
  const { data: lasts } = useRepoQuery(
    (r) =>
      entryIds.length
        ? r.getLastPerformances(entryIds, { excludeSessionId: sessionId })
        : Promise.resolve<Record<string, LastPerformance | undefined>>({}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [idsKey, sessionId],
  );
  const { data: settings } = useRepoQuery((r) => r.getSettings(), []);
  const { data: exercises } = useRepoQuery((r) => r.listExercises(), []);
  const nameOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of exercises ?? []) m.set(e.id, e.name);
    return m;
  }, [exercises]);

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

      const records: PersonalRecord[] = [];
      for (const exerciseId of new Set(done.entries.map((e) => e.exerciseId))) {
        const history = await repo.getExerciseHistory(exerciseId);
        const idx = history.findIndex((h) => h.sessionId === done.id);
        if (idx < 0) continue;
        const previous = computeRecords(exerciseId, history.slice(0, idx));
        records.push(...findNewRecords(previous, history[idx]));
      }
      if (records.length > 0) {
        const names = [...new Set(records.map((r) => nameOf.get(r.exerciseId) ?? r.exerciseId))];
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
    apply((s) => addEntry(s, ex));
  };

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
      <div className="screen stack">
        {session.entries.length === 0 && <div className="muted">{t('workout.empty')}</div>}
        {session.entries.map((entry, i) => {
          const last = lasts?.[entry.exerciseId];
          const hint = last
            ? progressionHint(last.sets, entry.targetSets, entry.repMax, increment)
            : null;
          return (
            <ExerciseEntryCard
              key={entry.id}
              entry={entry}
              name={nameOf.get(entry.exerciseId) ?? entry.exerciseId}
              originalName={
                entry.originalExerciseId
                  ? (nameOf.get(entry.originalExerciseId) ?? entry.originalExerciseId)
                  : null
              }
              last={last}
              hint={hint}
              weightStep={increment}
              canMoveUp={i > 0}
              canMoveDown={i < session.entries.length - 1}
              onUpdateSet={(setId, patch) => onSetUpdate(entry.id, setId, patch)}
              onAddSet={() =>
                apply((s) => {
                  const cur = s.entries.find((e) => e.id === entry.id);
                  return addSet(s, entry.id, { weightKg: cur ? weightForNewSet(cur.sets) : null });
                })
              }
              onRemoveSet={(setId) => apply((s) => removeSet(s, entry.id, setId))}
              onSwap={(ex) => apply((s) => swapEntryExercise(s, entry.id, ex.id))}
              onNote={(note) => apply((s) => setEntryNote(s, entry.id, note))}
              onMove={(dir) => apply((s) => moveEntry(s, entry.id, dir))}
              onRemove={() => apply((s) => removeEntry(s, entry.id))}
            />
          );
        })}
        <button type="button" className="btn btn-secondary btn-block" onClick={() => setAddOpen(true)}>
          {t('workout.addExercise')}
        </button>
      </div>

      <ExercisePicker
        open={addOpen}
        title={t('workout.pick.addTitle')}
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
