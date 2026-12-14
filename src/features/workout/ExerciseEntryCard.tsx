import { useEffect, useRef, useState } from 'react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import type { Exercise, LastPerformance, MuscleGroup, ProgressionHint, SessionEntry, SetLog } from '../../data';
import { formatDateShort, formatKg, formatSets } from '../../domain/format';
import { useT } from '../../i18n';
import { ExerciseIcon } from '../exercises/ExerciseIcon';
import { ExercisePicker } from '../exercises/ExercisePicker';
import { ExerciseName } from '../exercises/ExerciseName';
import { VariantChip, VariantSheet } from '../exercises/VariantSheet';
import { useFlushOnHide } from './useFlushOnHide';
import { SetRow } from './SetRow';
import { formatTarget, placeholderForSet, setLabel } from './workoutHelpers';
import styles from './workout.module.css';

export function ExerciseEntryCard(p: {
  entry: SessionEntry;
  name: string;
  group: MuscleGroup;
  exercise: Exercise | undefined;
  allExercises: Exercise[];
  sessionId: string;
  /** entry came from a program item that can be re-pointed */
  canUseInProgram: boolean;
  alternatives: Exercise[];
  excludeIds: string[];
  originalName: string | null;
  last: LastPerformance | undefined;
  hint: ProgressionHint | null;
  weightStep: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onUpdateSet: (setId: string, patch: Partial<SetLog>) => void;
  onAddSet: () => void;
  onAddWarmup: () => void;
  onRemoveSet: (setId: string) => void;
  onSwap: (exercise: Exercise, useInProgram?: boolean) => void;
  onNote: (note: string) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}): React.JSX.Element {
  const { t, locale } = useT();
  const { entry } = p;
  const [menuOpen, setMenuOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [altOpen, setAltOpen] = useState(false);
  const [variantOpen, setVariantOpen] = useState(false);
  const [pendingSwap, setPendingSwap] = useState<{ ex: Exercise; useInProgram: boolean } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [deleteSetId, setDeleteSetId] = useState<string | null>(null);

  const hasDone = entry.sets.some((x) => x.done); // warm-ups count too
  const chooseSwap = (ex: Exercise, useInProgram = false): void => {
    setAltOpen(false);
    setPickerOpen(false);
    setVariantOpen(false);
    if (hasDone) setPendingSwap({ ex, useInProgram });
    else p.onSwap(ex, useInProgram);
  };

  return (
    <section className={`card ${styles.card}`}>
      <div className={styles.cardHead}>
        <div className={styles.nameRow}>
          <div style={{ paddingTop: 12 }}>
            <ExerciseIcon group={p.group} exercise={p.exercise} size={32} />
          </div>
          <div className={styles.name}>{p.name}</div>
        </div>
        <VariantChip exercise={p.exercise} all={p.allExercises} onClick={() => setVariantOpen(true)} />
        <button
          type="button"
          className={`btn btn-icon btn-ghost ${styles.menuBtn}`}
          aria-label={t('workout.menu.label')}
          onClick={() => setMenuOpen(true)}
        >
          ⋯
        </button>
      </div>
      <div className="muted small">
        {t('workout.target', { target: formatTarget(entry) })}
        {entry.source === 'swap' && p.originalName
          ? ` ${t('workout.swappedFrom', { name: p.originalName })}`
          : ''}
      </div>
      {p.last && p.last.sets.length > 0 && (
        <div className="muted small">
          {t('workout.lastTime', {
            date: formatDateShort(p.last.date, locale),
            sets: formatSets(p.last.sets, locale),
          })}
        </div>
      )}
      {p.hint && (
        <div>
          <span className="badge badge-accent">
            {t('workout.hint', { kg: formatKg(p.hint.suggestedKg, locale) })}
          </span>
        </div>
      )}
      {entry.note && <div className={styles.noteText}>{entry.note}</div>}

      <div className={styles.colHead} aria-hidden="true">
        <span>#</span>
        <span>{t('workout.col.kg')}</span>
        <span>{t('workout.col.reps')}</span>
        <span />
      </div>
      {entry.sets.map((s, i) => (
        <SetRow
          key={s.id}
          label={setLabel(entry.sets, i)}
          warmupNo={entry.sets.slice(0, i + 1).filter((x) => x.warmup).length}
          set={s}
          placeholder={placeholderForSet(entry.sets, i, p.last?.sets)}
          weightStep={p.weightStep}
          onUpdate={(patch) => p.onUpdateSet(s.id, patch)}
          onDelete={() => setDeleteSetId(s.id)}
        />
      ))}
      <div className={styles.addRow}>
        <button type="button" className="btn btn-secondary btn-block" onClick={p.onAddSet}>
          {t('workout.addSet')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={p.onAddWarmup}>
          {t('workout.addWarmup')}
        </button>
      </div>

      <BottomSheet open={menuOpen} title={p.name} onClose={() => setMenuOpen(false)}>
        <div className={styles.sheetList}>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              setMenuOpen(false);
              setAltOpen(true);
            }}
          >
            {t('workout.menu.alternative')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              setMenuOpen(false);
              setNoteOpen(true);
            }}
          >
            {t('workout.menu.note')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            disabled={!p.canMoveUp}
            onClick={() => {
              setMenuOpen(false);
              p.onMove(-1);
            }}
          >
            {t('workout.menu.moveUp')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            disabled={!p.canMoveDown}
            onClick={() => {
              setMenuOpen(false);
              p.onMove(1);
            }}
          >
            {t('workout.menu.moveDown')}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={() => {
              setMenuOpen(false);
              setConfirmRemove(true);
            }}
          >
            {t('workout.menu.remove')}
          </button>
        </div>
      </BottomSheet>

      <BottomSheet open={altOpen} title={t('workout.menu.alternative')} onClose={() => setAltOpen(false)}>
        <div className={styles.sheetList}>
          {p.alternatives.length === 0 && <div className="muted">{t('workout.alt.none')}</div>}
          {p.alternatives.map((ex) => (
            <button key={ex.id} type="button" className={styles.pickRow} onClick={() => chooseSwap(ex)}>
              <ExerciseIcon group={ex.muscleGroup} exercise={ex} size={32} />
              <span style={{ marginLeft: 8, minWidth: 0, overflowWrap: 'anywhere' }}>
                <ExerciseName exercise={ex} all={p.allExercises} />
              </span>
            </button>
          ))}
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              setAltOpen(false);
              setPickerOpen(true);
            }}
          >
            {t('workout.alt.all')}
          </button>
        </div>
      </BottomSheet>
      <ConfirmSheet
        open={pendingSwap !== null}
        title={t('workout.swap.title')}
        message={t('workout.swap.message')}
        confirmLabel={t('workout.swap.confirm')}
        destructive
        onConfirm={() => {
          const pending = pendingSwap;
          setPendingSwap(null);
          if (pending) p.onSwap(pending.ex, pending.useInProgram);
        }}
        onCancel={() => setPendingSwap(null)}
      />
      {p.exercise && (
        <VariantSheet
          open={variantOpen}
          current={p.exercise}
          all={p.allExercises}
          excludeIds={p.excludeIds}
          excludeSessionId={p.sessionId}
          programToggle={p.canUseInProgram}
          onSelect={chooseSwap}
          onClose={() => setVariantOpen(false)}
        />
      )}
      <ExercisePicker
        open={pickerOpen}
        title={t('workout.menu.alternative')}
        excludeIds={p.excludeIds}
        onPick={(ex) => chooseSwap(ex)}
        onClose={() => setPickerOpen(false)}
      />
      <ConfirmSheet
        open={confirmRemove}
        title={t('workout.remove.title')}
        confirmLabel={t('workout.menu.remove')}
        destructive
        onConfirm={() => {
          setConfirmRemove(false);
          p.onRemove();
        }}
        onCancel={() => setConfirmRemove(false)}
      />
      <ConfirmSheet
        open={deleteSetId !== null}
        title={t('workout.set.deleteTitle')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          if (deleteSetId) p.onRemoveSet(deleteSetId);
          setDeleteSetId(null);
        }}
        onCancel={() => setDeleteSetId(null)}
      />
      {noteOpen && (
        <NoteSheet
          title={p.name}
          initial={entry.note}
          onChange={p.onNote}
          onClose={() => setNoteOpen(false)}
        />
      )}
    </section>
  );
}

function NoteSheet(p: {
  title: string;
  initial: string;
  onChange: (note: string) => void;
  onClose: () => void;
}): React.JSX.Element {
  const { t } = useT();
  const [value, setValue] = useState(p.initial);
  const latest = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChangeRef = useRef(p.onChange);
  onChangeRef.current = p.onChange;

  useFlushOnHide(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
      onChangeRef.current(latest.current);
    }
  });

  useEffect(
    () => () => {
      // flush pending debounce on close
      if (timer.current) {
        clearTimeout(timer.current);
        onChangeRef.current(latest.current);
      }
    },
    [],
  );

  return (
    <BottomSheet open title={`${p.title} · ${t('workout.note.title')}`} onClose={p.onClose}>
      <div className="stack">
        <textarea
          className={`input ${styles.textarea}`}
          autoFocus
          value={value}
          placeholder={t('workout.note.placeholder')}
          aria-label={t('workout.note.aria')}
          onChange={(e) => {
            const v = e.target.value;
            setValue(v);
            latest.current = v;
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => {
              timer.current = null;
              onChangeRef.current(v);
            }, 500);
          }}
        />
        <button type="button" className="btn btn-primary btn-block" onClick={p.onClose}>
          {t('common.ok')}
        </button>
      </div>
    </BottomSheet>
  );
}
