import { useT } from '../../i18n';
import type { RestTimer } from './useRestTimer';
import { formatClock } from './workoutHelpers';
import styles from './workout.module.css';

export function RestBar(p: { timer: RestTimer }): React.JSX.Element | null {
  const { t } = useT();
  const { timer } = p;
  if (!timer.active) return null;
  return (
    <div
      className={`${styles.restBar} ${timer.expired ? styles.restDone : ''}`}
      role="timer"
      aria-live="off"
    >
      <div className={styles.restClock}>
        {timer.expired ? t('workout.rest.done') : formatClock(timer.secondsLeft)}
      </div>
      <button type="button" className={styles.restBtn} onClick={() => timer.add(-15)}>
        {t('workout.rest.minus')}
      </button>
      <button type="button" className={styles.restBtn} onClick={() => timer.add(15)}>
        {t('workout.rest.plus')}
      </button>
      <button type="button" className={styles.restBtn} onClick={timer.skip}>
        {t('workout.rest.skip')}
      </button>
    </div>
  );
}
