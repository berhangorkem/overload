import { useState } from 'react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { useRepoQuery } from '../../data';
import type { Exercise, LastPerformance } from '../../data';
import { formatSets } from '../../domain/format';
import { EQUIPMENT_LABEL, exerciseLabel, variantsOf } from '../../domain/variants';
import { useT } from '../../i18n';
import styles from '../workout/workout.module.css';
import { ExerciseIcon } from './ExerciseIcon';
import { ExerciseName } from './ExerciseName';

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

/**
 * "Alternatifler" sheet (§12.7): the family's variants (Section 1) plus the manual alternatives (Section 2).
 */
export function AlternativesSheet(p: {
  open: boolean;
  current: Exercise | undefined;
  all: Exercise[];
  /** manual alternatives (alternativeIds), already filtered by the caller */
  alternatives: Exercise[];
  /** exercise ids that may not be picked (already in the session) */
  excludeIds?: string[];
  /** show the "use in program too" checkbox */
  programToggle?: boolean;
  excludeSessionId?: string;
  onSelect: (exercise: Exercise, useInProgram: boolean) => void;
  /** opens the full exercise picker (button shown when provided) */
  onAll?: () => void;
  onClose: () => void;
}): React.JSX.Element | null {
  if (!p.open) return null;
  return <AlternativesBody {...p} />;
}

function AlternativesBody(p: Parameters<typeof AlternativesSheet>[0]): React.JSX.Element {
  const { t, locale } = useT();
  const [useInProgram, setUseInProgram] = useState(false);
  const variants = p.current && p.current.equipment ? variantsOf(p.current, p.all) : [];
  const hasVariants = variants.length >= 2;
  const variantIds = new Set(variants.map((v) => v.id));
  const others = p.alternatives.filter((a) => !variantIds.has(a.id));
  const ids = variants.map((v) => v.id);
  const { data: lasts } = useRepoQuery(
    (r) =>
      ids.length === 0
        ? Promise.resolve({} as Record<string, LastPerformance | undefined>)
        : r.getLastPerformances(ids, p.excludeSessionId ? { excludeSessionId: p.excludeSessionId } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids.join(','), p.excludeSessionId],
  );
  const blocked = new Set(p.excludeIds ?? []);
  const both = hasVariants && others.length > 0;
  return (
    <BottomSheet open title={t('workout.alt.title')} onClose={p.onClose}>
      <div className={styles.sheetList}>
        {!hasVariants && others.length === 0 && <div className="muted">{t('workout.alt.none')}</div>}
        {hasVariants && both && <div className={styles.group}>{t('workout.alt.variants')}</div>}
        {hasVariants &&
          variants.map((v) => {
            const isCurrent = v.id === p.current?.id;
            const inWorkout = !isCurrent && blocked.has(v.id);
            const last = lasts?.[v.id];
            const label = exerciseLabel(v, p.all);
            return (
              <button
                key={v.id}
                type="button"
                className={styles.pickRow}
                disabled={isCurrent || inWorkout}
                aria-current={isCurrent ? 'true' : undefined}
                style={{ opacity: inWorkout ? 0.55 : 1 }}
                onClick={() => p.onSelect(v, useInProgram)}
              >
                <ExerciseIcon group={v.muscleGroup} exercise={v} size={32} />
                <span style={{ marginLeft: 8, minWidth: 0, overflowWrap: 'anywhere', flex: 1 }}>
                  <span>
                    {label.name}
                    {label.equipment && (
                      <span className="muted" style={{ whiteSpace: 'nowrap' }}>
                        {' '}
                        · {label.equipment}
                      </span>
                    )}
                    {isCurrent && ' ✓'}
                  </span>
                  <span className="muted small" style={{ display: 'block' }}>
                    {inWorkout
                      ? t('workout.variant.inWorkout')
                      : last && last.sets.length > 0
                        ? t('workout.variant.last', { sets: formatSets(last.sets, locale) })
                        : t('workout.variant.noHistory')}
                  </span>
                </span>
              </button>
            );
          })}
        {hasVariants && p.programToggle && (
          <label className={styles.toggleRow}>
            <input
              type="checkbox"
              checked={useInProgram}
              onChange={(e) => setUseInProgram(e.target.checked)}
            />
            <span>{t('workout.variant.useInProgram')}</span>
          </label>
        )}
        {both && <div className={styles.group}>{t('workout.alt.others')}</div>}
        {others.map((ex) => (
          <button key={ex.id} type="button" className={styles.pickRow} onClick={() => p.onSelect(ex, false)}>
            <ExerciseIcon group={ex.muscleGroup} exercise={ex} size={32} />
            <span style={{ marginLeft: 8, minWidth: 0, overflowWrap: 'anywhere' }}>
              <ExerciseName exercise={ex} all={p.all} />
            </span>
          </button>
        ))}
        {p.onAll && (
          <button type="button" className="btn btn-secondary btn-block" onClick={p.onAll}>
            {t('workout.alt.all')}
          </button>
        )}
      </div>
    </BottomSheet>
  );
}
