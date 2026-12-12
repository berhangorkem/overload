import { useState } from 'react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import type { ProgramItem } from '../../data';
import { validateProgramItem } from '../../domain/programOps';
import { useT } from '../../i18n';
import { NumberStepper } from '../workout/NumberStepper';
import styles from '../workout/workout.module.css';

// Intensity quick chips are user data (identical in both languages), not UI strings.
const INTENSITY_CHIPS = ['RIR 1', 'RIR 1-2', 'RIR 1-Failure', 'Failure'] as const;

export function ProgramItemEditor(p: {
  open: boolean;
  item: ProgramItem | null;
  name: string;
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
  onSave: (item: ProgramItem) => void;
  onRemove: (itemId: string) => void;
  onClose: () => void;
}): React.JSX.Element {
  const { t } = useT();
  const [draft, setDraft] = useState<ProgramItem>(p.item);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const ref = validateProgramItem(draft);
  const patch = (x: Partial<ProgramItem>): void => setDraft((d) => ({ ...d, ...x }));

  return (
    <BottomSheet open title={p.name} onClose={p.onClose}>
      <div className="stack">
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
          <span className={styles.fieldLabel}>{t('program.editor.intensity')}</span>
          <input
            className="input"
            value={draft.intensity}
            onChange={(e) => patch({ intensity: e.target.value })}
          />
        </label>
        <div className={styles.chipRow}>
          {INTENSITY_CHIPS.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip ${draft.intensity === c ? 'chip-active' : ''}`}
              style={{ minHeight: 44 }}
              onClick={() => patch({ intensity: c })}
            >
              {c}
            </button>
          ))}
          <button
            type="button"
            className="chip"
            style={{ minHeight: 44, minWidth: 44 }}
            aria-label={t('program.editor.clearIntensity')}
            onClick={() => patch({ intensity: '' })}
          >
            —
          </button>
        </div>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{t('program.editor.note')}</span>
          <input
            className="input"
            value={draft.note}
            onChange={(e) => patch({ note: e.target.value })}
          />
        </label>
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
