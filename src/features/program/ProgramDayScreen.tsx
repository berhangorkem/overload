import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { toast } from '../../components/ui/toast';
import { DAY_KEYS, useRepoQuery, useRepository } from '../../data';
import type { DayKey, Exercise, ProgramDay, ProgramItem } from '../../data';
import { dayLabel } from '../../domain/dates';
import { dayTitle } from '../../domain/format';
import {
  addProgramItem,
  moveProgramItem,
  removeProgramItem,
  updateProgramItem,
} from '../../domain/programOps';
import { repoErrorText, useT } from '../../i18n';
import { ExerciseIcon } from '../exercises/ExerciseIcon';
import { exerciseLabel } from '../../domain/variants';
import { ExercisePicker } from '../exercises/ExercisePicker';
import { useFlushOnHide } from '../workout/useFlushOnHide';
import { formatTarget } from '../workout/workoutHelpers';
import styles from '../workout/workout.module.css';
import { ProgramItemEditor } from './ProgramItemEditor';

function isDayKey(x: string): x is DayKey {
  return (DAY_KEYS as readonly string[]).includes(x);
}

const nameClamp: React.CSSProperties = {
  minWidth: 0,
  overflow: 'hidden',
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: 2,
  overflowWrap: 'anywhere',
};

export function ProgramDayScreen(): React.JSX.Element {
  const { dayKey = '' } = useParams();
  const { t, locale } = useT();
  const repo = useRepository();

  const [day, setDay] = useState<ProgramDay | null>(null);
  const [missing, setMissing] = useState(false);
  const dayRef = useRef<ProgramDay | null>(null);
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmRest, setConfirmRest] = useState(false);

  const { data: exercises } = useRepoQuery((r) => r.listExercises(), []);
  const exById = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const e of exercises ?? []) m.set(e.id, e);
    return m;
  }, [exercises]);
  const nameOf = { get: (id: string): string | undefined => exById.get(id)?.name };

  const rowLabel = (id: string): { name: string; equipment: string | null } => {
    const ex = exById.get(id);
    return ex ? exerciseLabel(ex, exercises ?? []) : { name: id, equipment: null };
  };

  const persist = useCallback(
    (next: ProgramDay): void => {
      repo.saveProgramDay(next).catch((e) => toast(repoErrorText(t, e), { kind: 'error' }));
    },
    [repo, t],
  );

  useEffect(() => {
    let cancelled = false;
    setDay(null);
    setMissing(false);
    dayRef.current = null;
    if (!isDayKey(dayKey)) {
      setMissing(true);
      return;
    }
    repo
      .getProgramDay(dayKey)
      .then((d) => {
        if (cancelled) return;
        dayRef.current = d;
        setDay(d);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [repo, dayKey]);

  // flush a pending title save when leaving
  const persistRef = useRef(persist);
  persistRef.current = persist;
  useEffect(
    () => () => {
      if (titleTimer.current && dayRef.current) {
        clearTimeout(titleTimer.current);
        persistRef.current(dayRef.current);
      }
    },
    [],
  );

  useFlushOnHide(() => {
    if (titleTimer.current && dayRef.current) {
      clearTimeout(titleTimer.current);
      titleTimer.current = null;
      persistRef.current(dayRef.current);
    }
  });

  /** Apply + save immediately. */
  const apply = (fn: (d: ProgramDay) => ProgramDay): void => {
    const cur = dayRef.current;
    if (!cur) return;
    const next = fn(cur);
    if (titleTimer.current) {
      clearTimeout(titleTimer.current);
      titleTimer.current = null;
    }
    dayRef.current = next;
    setDay(next);
    persist(next);
  };

  const onTitle = (title: string): void => {
    const cur = dayRef.current;
    if (!cur) return;
    const next = { ...cur, title };
    dayRef.current = next;
    setDay(next);
    if (titleTimer.current) clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => {
      titleTimer.current = null;
      if (dayRef.current) persist(dayRef.current);
    }, 500);
  };

  if (missing) {
    return (
      <div className="screen">
        <EmptyState
          title={t('common.notFound')}
          action={
            <Link className="btn btn-secondary" to="/program">
              {t('common.back')}
            </Link>
          }
        />
      </div>
    );
  }
  if (!day) return <div className="screen" />;

  const editing = day.items.find((i) => i.id === editingId) ?? null;

  const onRestToggle = (checked: boolean): void => {
    if (checked && day.items.length > 0) {
      setConfirmRest(true);
      return;
    }
    apply((d) => ({ ...d, isRest: checked }));
  };

  const onPick = (ex: Exercise): void => {
    setPickerOpen(false);
    apply((d) => addProgramItem(d, ex.id));
  };

  const onSaveItem = (item: ProgramItem): void => {
    setEditingId(null);
    apply((d) => updateProgramItem(d, item.id, item));
  };

  return (
    <div>
      <PageHeader
        title={dayLabel(day.id, 'long', locale)}
        subtitle={dayTitle(day, locale)}
        backTo="/program"
      />
      <div className="screen stack">
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{t('program.day.titleLabel')}</span>
          <input
            className="input"
            value={day.title}
            placeholder={t('program.day.titlePlaceholder')}
            onChange={(e) => onTitle(e.target.value)}
          />
        </label>
        <label className={styles.toggleRow}>
          <input
            type="checkbox"
            checked={day.isRest}
            onChange={(e) => onRestToggle(e.target.checked)}
          />
          <span>{t('program.rest.toggle')}</span>
        </label>

        {day.isRest && day.items.length > 0 && (
          <div className="muted small">{t('program.restHidden')}</div>
        )}
        {!day.isRest && day.items.length === 0 && <div className="muted">{t('program.empty')}</div>}
        {!day.isRest && day.items.length > 0 && (
          <div className="list">
            {day.items.map((item, i) => (
              <div key={item.id} className="list-item" style={{ padding: 0 }}>
                <button type="button" className={styles.rowBtn} onClick={() => setEditingId(item.id)}>
                  <span className={styles.itemName} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ExerciseIcon
                      group={exById.get(item.exerciseId)?.muscleGroup ?? 'other'}
                      exercise={exById.get(item.exerciseId)}
                      size={32}
                    />
                    <span style={nameClamp}>{rowLabel(item.exerciseId).name}</span>
                  </span>
                  <span className="muted small">
                    {[rowLabel(item.exerciseId).equipment, formatTarget(item)].filter(Boolean).join(' · ')}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-ghost"
                  style={{ minWidth: 36, padding: 0 }}
                  aria-label={t('program.moveUp')}
                  disabled={i === 0}
                  onClick={() => apply((d) => moveProgramItem(d, item.id, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-ghost"
                  style={{ minWidth: 36, padding: 0 }}
                  aria-label={t('program.moveDown')}
                  disabled={i === day.items.length - 1}
                  onClick={() => apply((d) => moveProgramItem(d, item.id, 1))}
                >
                  ↓
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-block"
          onClick={() => setPickerOpen(true)}
        >
          {t('program.addExercise')}
        </button>
        <div className="muted small">{t('program.footer')}</div>
      </div>

      <ExercisePicker
        open={pickerOpen}
        title={t('program.pick.title')}
        onPick={onPick}
        onClose={() => setPickerOpen(false)}
      />
      <ProgramItemEditor
        open={editing !== null}
        item={editing}
        exercise={editing ? exById.get(editing.exerciseId) : undefined}
        exercises={exById}
        name={editing ? (nameOf.get(editing.exerciseId) ?? editing.exerciseId) : ''}
        onSave={onSaveItem}
        onRemove={(id) => {
          setEditingId(null);
          apply((d) => removeProgramItem(d, id));
        }}
        onClose={() => setEditingId(null)}
      />
      <ConfirmSheet
        open={confirmRest}
        title={t('program.rest.confirmTitle')}
        message={t('program.rest.confirmMessage')}
        confirmLabel={t('common.ok')}
        onConfirm={() => {
          setConfirmRest(false);
          apply((d) => ({ ...d, isRest: true }));
        }}
        onCancel={() => setConfirmRest(false)}
      />
    </div>
  );
}
