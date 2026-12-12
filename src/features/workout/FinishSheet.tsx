import { useMemo, useState } from 'react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import type { WorkoutSession } from '../../data';
import { finalizeSession } from '../../domain/sessionOps';
import { sessionStats } from '../../domain/calc';
import { formatDuration, formatNumber } from '../../domain/format';
import { useT } from '../../i18n';
import { hasUndoneSetsWithValues } from './workoutHelpers';
import styles from './workout.module.css';

export function FinishSheet(p: {
  open: boolean;
  session: WorkoutSession;
  busy: boolean;
  onConfirm: (note: string) => void;
  onClose: () => void;
}): React.JSX.Element | null {
  const { t, locale } = useT();
  const [note, setNote] = useState(p.session.note);

  const stats = useMemo(
    () => (p.open ? sessionStats(finalizeSession(p.session, new Date().toISOString())) : null),
    [p.open, p.session],
  );
  if (!p.open || !stats) return null;

  const parts = [
    t('common.exerciseCount', { count: stats.exerciseCount }),
    t('common.setCount', { count: stats.setCount }),
    t('common.volumeKg', { value: formatNumber(stats.volumeKg, locale) }),
  ];
  if (stats.durationMin !== null) parts.push(formatDuration(stats.durationMin, locale));

  return (
    <BottomSheet open title={t('workout.finishSheet.title')} onClose={p.onClose}>
      <div className="stack">
        <div>{parts.join(' · ')}</div>
        {hasUndoneSetsWithValues(p.session.entries) && (
          <div className="badge badge-warning">{t('workout.finishSheet.warning')}</div>
        )}
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{t('workout.finishSheet.noteLabel')}</span>
          <textarea
            className={`input ${styles.textarea}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={p.busy}
          onClick={() => p.onConfirm(note)}
        >
          {t('workout.finishSheet.confirm')}
        </button>
      </div>
    </BottomSheet>
  );
}
