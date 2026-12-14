import { useState } from 'react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { useRepoQuery } from '../../data';
import type { Exercise } from '../../data';
import { formatSets } from '../../domain/format';
import { EQUIPMENT_LABEL, exerciseLabel, variantsOf } from '../../domain/variants';
import { useT } from '../../i18n';
import styles from '../workout/workout.module.css';
import { ExerciseIcon } from './ExerciseIcon';

/** Compact chip showing the current equipment ("Smith ▾"). Renders nothing when there are no siblings. */
export function VariantChip(p: {
  exercise: Exercise | undefined;
  all: Exercise[];
  onClick: () => void;
}): React.JSX.Element | null {
  const { t } = useT();
  const ex = p.exercise;
  if (!ex || !ex.equipment || variantsOf(ex, p.all).length < 2) return null;
  return (
    <button
      type="button"
      className={styles.variantChip}
      aria-label={t('workout.variant.aria', { name: EQUIPMENT_LABEL[ex.equipment] })}
      onClick={p.onClick}
    >
      <span className={styles.variantChipFace}>{EQUIPMENT_LABEL[ex.equipment]} ▾</span>
    </button>
  );
}

export function VariantSheet(p: {
  open: boolean;
  current: Exercise;
  all: Exercise[];
  /** exercise ids that may not be picked (already in the session) */
  excludeIds?: string[];
  /** show the "use in program too" checkbox */
  programToggle?: boolean;
  excludeSessionId?: string;
  onSelect: (exercise: Exercise, useInProgram: boolean) => void;
  onClose: () => void;
}): React.JSX.Element | null {
  if (!p.open) return null;
  return <VariantBody {...p} />;
}

function VariantBody(p: Parameters<typeof VariantSheet>[0]): React.JSX.Element {
  const { t, locale } = useT();
  const [useInProgram, setUseInProgram] = useState(false);
  const variants = variantsOf(p.current, p.all);
  const ids = variants.map((v) => v.id);
  const { data: lasts } = useRepoQuery(
    (r) => r.getLastPerformances(ids, p.excludeSessionId ? { excludeSessionId: p.excludeSessionId } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids.join(','), p.excludeSessionId],
  );
  const blocked = new Set(p.excludeIds ?? []);
  return (
    <BottomSheet open title={t('workout.variant.title')} onClose={p.onClose}>
      <div className={styles.sheetList}>
        {variants.map((v) => {
          const isCurrent = v.id === p.current.id;
          const last = lasts?.[v.id];
          const label = exerciseLabel(v, p.all);
          return (
            <button
              key={v.id}
              type="button"
              className={styles.pickRow}
              disabled={isCurrent || blocked.has(v.id)}
              aria-current={isCurrent ? 'true' : undefined}
              style={{ opacity: !isCurrent && blocked.has(v.id) ? 0.45 : 1 }}
              onClick={() => p.onSelect(v, useInProgram)}
            >
              <ExerciseIcon group={v.muscleGroup} exercise={v} size={32} />
              <span style={{ marginLeft: 8, minWidth: 0, overflowWrap: 'anywhere', flex: 1 }}>
                <span>
                  {label.name}
                  {label.equipment && <span className="muted"> · {label.equipment}</span>}
                  {isCurrent && ' ✓'}
                </span>
                <span className="muted small" style={{ display: 'block' }}>
                  {last && last.sets.length > 0
                    ? t('workout.variant.last', { sets: formatSets(last.sets, locale) })
                    : t('workout.variant.noHistory')}
                </span>
              </span>
            </button>
          );
        })}
        {p.programToggle && (
          <label className={styles.toggleRow}>
            <input
              type="checkbox"
              checked={useInProgram}
              onChange={(e) => setUseInProgram(e.target.checked)}
            />
            <span>{t('workout.variant.useInProgram')}</span>
          </label>
        )}
      </div>
    </BottomSheet>
  );
}
