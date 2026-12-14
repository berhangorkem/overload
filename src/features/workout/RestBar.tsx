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
      className={`${styles.restBar} ${timer.alert ? styles.restAlert : ''}`}
      role="timer"
      aria-live="off"
    >
      <span className={styles.restLabel}>
        {timer.alert ? t('workout.rest.alert') : t('workout.rest.title')}
      </span>
      <span className={styles.restClock}>{formatClock(timer.seconds)}</span>
      <button
        type="button"
        className={styles.restBtn}
        aria-label={t('workout.rest.reset')}
        onClick={timer.start}
      >
        ↺
      </button>
      <button
        type="button"
        className={styles.restBtn}
        aria-label={t('workout.rest.stop')}
        onClick={timer.stop}
      >
        ■
      </button>
    </div>
  );
}
