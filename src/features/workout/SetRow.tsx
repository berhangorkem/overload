import { useRef } from 'react';
import type { PerformedSet, SetLog } from '../../data/types';
import { useT } from '../../i18n';
import { NumberStepper } from './NumberStepper';
import { unlockAudio } from './restAlert';
import { resolveSetValues } from './workoutHelpers';
import styles from './workout.module.css';

export function SetRow(p: {
  label: string;
  /** 1-based position among warm-ups (for the delete aria-label). */
  warmupNo: number;
  set: SetLog;
  placeholder: PerformedSet | undefined;
  weightStep: number;
  onUpdate: (patch: Partial<SetLog>) => void;
  onDelete: () => void;
}): React.JSX.Element {
  const { t } = useT();
  const weightRef = useRef<HTMLInputElement>(null);
  const repsRef = useRef<HTMLInputElement>(null);
  const { set } = p;

  const toggleDone = (): void => {
    if (set.done) {
      p.onUpdate({ done: false });
      return;
    }
    unlockAudio(); // inside the tap gesture so iOS lets the 3:00 alert beep later
    // read what is typed right now: the draft may not have been committed yet (iOS keeps focus on tap)
    const { weightKg, reps } = resolveSetValues(
      { weight: weightRef.current?.value ?? '', reps: repsRef.current?.value ?? '' },
      set,
      p.placeholder,
    );
    if (weightKg === null) {
      weightRef.current?.focus();
      return;
    }
    if (reps === null) {
      repsRef.current?.focus();
      return;
    }
    p.onUpdate({ weightKg, reps, done: true });
  };

  return (
    <div className={`${styles.setRow} ${set.done ? styles.setDone : ''} ${set.warmup ? styles.setWarmup : ''}`}>
      <button
        type="button"
        className={styles.setNum}
        aria-label={set.warmup ? t('workout.set.deleteWarmupAria', { n: p.warmupNo }) : t('workout.set.deleteAria', { n: p.label })}
        onClick={p.onDelete}
      >
        {p.label}
      </button>
      <NumberStepper
        value={set.weightKg}
        placeholder={p.placeholder?.weightKg ?? null}
        step={p.weightStep}
        min={0}
        mode="decimal"
        ariaLabel={t('workout.weightAria')}
        inputRef={weightRef}
        onCommit={(v) => p.onUpdate({ weightKg: v })}
      />
      <NumberStepper
        value={set.reps}
        placeholder={p.placeholder?.reps ?? null}
        step={1}
        min={1}
        mode="int"
        ariaLabel={t('workout.repsAria')}
        inputRef={repsRef}
        onCommit={(v) => p.onUpdate({ reps: v })}
      />
      <button
        type="button"
        className={`${styles.check} ${set.done ? styles.checkOn : ''}`}
        aria-label={set.done ? t('workout.unmarkDone') : t('workout.markDone')}
        aria-pressed={set.done}
        onClick={toggleDone}
      >
        ✓
      </button>
    </div>
  );
}
