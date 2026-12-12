import { useT } from '../../i18n';
import type { RestTimer } from './useRestTimer';
import { formatClock } from './workoutHelpers';
import styles from './workout.module.css';

export function RestBar(p: { timer: RestTimer }): React.JSX.Element | null {
  const { t } = useT();
  const { timer } = p;
  if (!timer.active) return null;
  return (
    <div className={styles.restBar} role="timer" aria-live="off">
      <div className={styles.restClock}>{t('workout.rest.label', { time: formatClock(timer.seconds) })}</div>
      <button type="button" className={styles.restBtn} onClick={timer.start}>
        {t('workout.rest.reset')}
      </button>
      <button type="button" className={styles.restBtn} onClick={timer.stop}>
        {t('workout.rest.stop')}
      </button>
    </div>
  );
}
