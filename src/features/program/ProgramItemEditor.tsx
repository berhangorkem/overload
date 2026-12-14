import { useMemo, useRef, useState } from 'react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import type { Exercise, ProgramItem } from '../../data';
import { useRepository } from '../../data';
import { toast } from '../../components/ui/toast';
import { ExerciseIcon } from '../exercises/ExerciseIcon';
import { ExercisePicker } from '../exercises/ExercisePicker';
import { exerciseLabelText } from '../exercises/exerciseSearch';
import { ExerciseName } from '../exercises/ExerciseName';
import { VariantChip } from '../exercises/VariantSheet';
import { EQUIPMENT_LABEL, variantsOf } from '../../domain/variants';
import { validateProgramItem } from '../../domain/programOps';
import { repoErrorText, useT } from '../../i18n';
import { NumberStepper } from '../workout/NumberStepper';
import styles from '../workout/workout.module.css';

export function ProgramItemEditor(p: {
  open: boolean;
  item: ProgramItem | null;
  name: string;
  exercise: Exercise | undefined;
  exercises: Map<string, Exercise>;
  onSave: (item: ProgramItem) => void;
  onRemove: (itemId: string) => void;
  onClose: () => void;
}): React.JSX.Element | null {
  if (!p.open || !p.item) return null;
  return <EditorBody key={p.item.id} {...p} item={p.item} />;
}

function EditorBody(p: {
  item: ProgramItem;
  name: string;
  exercise: Exercise | undefined;
  exercises: Map<string, Exercise>;
  onSave: (item: ProgramItem) => void;
  onRemove: (itemId: string) => void;
  onClose: () => void;
}): React.JSX.Element {
  const { t } = useT();
  const [draft, setDraft] = useState<ProgramItem>(p.item);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [pickAlt, setPickAlt] = useState(false);
  const altRef = useRef<HTMLDivElement>(null);
  const allEx = useMemo(() => Array.from(p.exercises.values()), [p.exercises]);
  const repo = useRepository();

  // everything below derives from the draft exercise, so it follows a variant switch
  const draftEx = p.exercises.get(draft.exerciseId) ?? (draft.exerciseId === p.item.exerciseId ? p.exercise : undefined);
  const altIds = draftEx?.alternativeIds ?? [];
  const siblings = draftEx?.equipment ? variantsOf(draftEx, allEx).filter((v) => v.id !== draftEx.id) : [];
  const title = draftEx ? exerciseLabelText(draftEx, allEx) : p.name;

  const saveAlts = (ids: string[]): void => {
    repo
      .updateExercise(draft.exerciseId, { alternativeIds: ids })
      .catch((e) => toast(repoErrorText(t, e), { kind: 'error' }));
  };

  const ref = validateProgramItem(draft);
  const patch = (x: Partial<ProgramItem>): void => setDraft((d) => ({ ...d, ...x }));

  return (
    <BottomSheet open title={title} onClose={p.onClose}>
      <div className="stack">
        {draftEx && allEx.length > 0 && (
          <div className="row" style={{ alignItems: 'center' }}>
            <VariantChip exercise={draftEx} all={allEx} onClick={() => altRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })} />
          </div>
        )}
        <div className={styles.field}>
          <span className={styles.fieldLabel}>{t('program.editor.sets')}</span>
          <NumberStepper
            value={draft.targetSets}
            step={1}
            min={1}
            mode="int"
            ariaLabel={t('program.editor.sets')}
            onCommit={(v) => v !== null && patch({ targetSets: v })}
          />
        </div>
        <div className={styles.field}>
          <span className={styles.fieldLabel}>{t('program.editor.reps')}</span>
          <div className="row">
            <div style={{ flex: 1, minWidth: 0 }}>
              <NumberStepper
                value={draft.repMin}
                step={1}
                min={1}
                mode="int"
                ariaLabel={t('program.editor.repMin')}
                onCommit={(v) => v !== null && patch({ repMin: v })}
              />
            </div>
            <span aria-hidden="true">–</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <NumberStepper
                value={draft.repMax}
                step={1}
                min={1}
                mode="int"
                ariaLabel={t('program.editor.repMax')}
                onCommit={(v) => v !== null && patch({ repMax: v })}
              />
            </div>
          </div>
        </div>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{t('program.editor.note')}</span>
          <input
            className="input"
            value={draft.note}
            onChange={(e) => patch({ note: e.target.value })}
          />
        </label>
        <div className={styles.field} ref={altRef}>
          <span className={styles.fieldLabel}>{t('program.editor.alternatives')}</span>
          {siblings.map((v) => (
            <button
              key={v.id}
              type="button"
              className={styles.pickRow}
              onClick={() => patch({ exerciseId: v.id })}
            >
              <ExerciseIcon group={v.muscleGroup} exercise={v} size={32} />
              <span style={{ marginLeft: 8, minWidth: 0, overflowWrap: 'anywhere' }}>
                {v.equipment ? EQUIPMENT_LABEL[v.equipment] : v.name}
              </span>
            </button>
          ))}
          {siblings.length === 0 && altIds.length === 0 && <div className="muted small">{t('program.editor.noAlternatives')}</div>}
          {altIds.map((id) => {
            const ex = p.exercises.get(id);
            const name = ex?.name ?? id;
            return (
              <div key={id} className={styles.orderRow}>
                <div className={styles.orderMain} style={{ cursor: 'default' }}>
                  <ExerciseIcon group={ex?.muscleGroup ?? 'other'} exercise={ex} size={32} />
                  <span className={styles.itemName}>
                    <ExerciseName exercise={ex} all={allEx} fallback={name} />
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-icon btn-ghost"
                  aria-label={t('program.editor.removeAlternative', { name })}
                  onClick={() => saveAlts(altIds.filter((x) => x !== id))}
                >
                  ✕
                </button>
              </div>
            );
          })}
          <button type="button" className="btn btn-secondary btn-block" onClick={() => setPickAlt(true)}>
            {t('program.editor.addAlternative')}
          </button>
        </div>
        {ref && <div className={styles.error}>{t(ref.key, ref.params)}</div>}
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={ref !== null}
          onClick={() => p.onSave(draft)}
        >
          {t('common.save')}
        </button>
        <button
          type="button"
          className="btn btn-danger btn-block"
          onClick={() => setConfirmRemove(true)}
        >
          {t('program.editor.remove')}
        </button>
      </div>
      <ExercisePicker
        open={pickAlt}
        title={t('program.editor.alternatives')}
        hideIds={[draft.exerciseId, ...altIds, ...siblings.map((v) => v.id)]}
        onPick={(ex) => {
          setPickAlt(false);
          saveAlts([...altIds, ex.id]);
        }}
        onClose={() => setPickAlt(false)}
      />
      <ConfirmSheet
        open={confirmRemove}
        title={t('program.editor.removeTitle')}
        confirmLabel={t('program.editor.remove')}
        destructive
        onConfirm={() => {
          setConfirmRemove(false);
          p.onRemove(p.item.id);
        }}
        onCancel={() => setConfirmRemove(false)}
      />
    </BottomSheet>
  );
}
