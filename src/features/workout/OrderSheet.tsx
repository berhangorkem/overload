import { BottomSheet } from '../../components/ui/BottomSheet';
import type { MuscleGroup, SessionEntry } from '../../data';
import { useT } from '../../i18n';
import { ExerciseIcon } from '../exercises/ExerciseIcon';
import { entryState, workingCounts } from './workoutHelpers';
import styles from './workout.module.css';

export function OrderSheet(p: {
  open: boolean;
  entries: SessionEntry[];
  currentId: string | null;
  nameOf: (exerciseId: string) => string;
  groupOf: (exerciseId: string) => MuscleGroup;
  onJump: (entryId: string) => void;
  onMove: (entryId: string, dir: -1 | 1) => void;
  onAdd: () => void;
  onClose: () => void;
}): React.JSX.Element | null {
  const { t } = useT();
  if (!p.open) return null;
  return (
    <BottomSheet open title={t('workout.order.title')} onClose={p.onClose}>
      <div className="stack">
        {p.entries.map((e, i) => {
          const state = entryState(e);
          const counts = workingCounts(e.sets);
          return (
            <div
              key={e.id}
              className={`${styles.orderRow} ${e.id === p.currentId ? styles.orderCurrent : ''}`}
            >
              <button type="button" className={styles.orderMain} onClick={() => p.onJump(e.id)}>
                <ExerciseIcon group={p.groupOf(e.exerciseId)} />
                <span className={styles.grow}>
                  <span className={styles.itemName}>{p.nameOf(e.exerciseId)}</span>
                  <span className="muted small" style={{ display: 'block' }}>
                    {t(`workout.state.${state}`)} · {counts.done}/{counts.total}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className="btn btn-icon btn-ghost"
                aria-label={t('workout.menu.moveUp')}
                disabled={i === 0}
                onClick={() => p.onMove(e.id, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="btn btn-icon btn-ghost"
                aria-label={t('workout.menu.moveDown')}
                disabled={i === p.entries.length - 1}
                onClick={() => p.onMove(e.id, 1)}
              >
                ↓
              </button>
            </div>
          );
        })}
        <button type="button" className="btn btn-secondary btn-block" onClick={p.onAdd}>
          {t('workout.addExercise')}
        </button>
      </div>
    </BottomSheet>
  );
}
