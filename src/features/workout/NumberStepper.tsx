import { useEffect, useState } from 'react';
import { formatKg, parseDecimal } from '../../domain/format';
import { useT } from '../../i18n';
import { useFlushOnHide } from './useFlushOnHide';
import { stepValue } from './workoutHelpers';
import styles from './workout.module.css';

export interface NumberStepperProps {
  value: number | null;
  /** Shown muted when value is null (last-time values). */
  placeholder?: number | null;
  step: number;
  min: number;
  mode: 'decimal' | 'int';
  ariaLabel: string;
  onCommit: (v: number | null) => void;
  inputRef?: React.Ref<HTMLInputElement>;
}

export function NumberStepper(p: NumberStepperProps): React.JSX.Element {
  const { t, locale } = useT();
  const fmt = (n: number | null): string =>
    n === null ? '' : p.mode === 'decimal' ? formatKg(n, locale) : String(n);

  const [draft, setDraft] = useState(fmt(p.value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(fmt(p.value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.value, focused, locale, p.mode]);

  const commit = (): void => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      if (p.value !== null) p.onCommit(null);
      return;
    }
    const parsed = parseDecimal(trimmed);
    if (parsed === null || parsed < p.min) {
      setDraft(fmt(p.value));
      return;
    }
    const n = (p.mode === 'int' ? Math.round(parsed) : Math.round(parsed * 100) / 100) + 0; // +0: no -0
    setDraft(fmt(n));
    if (n !== p.value) p.onCommit(n);
  };

  useFlushOnHide(() => {
    if (focused) commit();
  });

  const bump = (dir: -1 | 1): void => {
    const base = parseDecimal(draft) ?? p.value ?? p.placeholder ?? 0;
    const n = stepValue(base, p.step, dir, p.min);
    setDraft(fmt(n));
    p.onCommit(n);
  };

  return (
    <div className={styles.stepper}>
      <button
        type="button"
        className={styles.stepBtn}
        aria-label={t('workout.decrease')}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => bump(-1)}
      >
        −
      </button>
      <input
        ref={p.inputRef}
        className={styles.stepInput}
        type="text"
        inputMode={p.mode === 'decimal' ? 'decimal' : 'numeric'}
        enterKeyHint="done"
        autoComplete="off"
        aria-label={p.ariaLabel}
        value={draft}
        placeholder={p.placeholder != null ? fmt(p.placeholder) : ''}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => {
          setFocused(true);
          e.target.select();
        }}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
            e.currentTarget.blur();
          }
        }}
      />
      <button
        type="button"
        className={styles.stepBtn}
        aria-label={t('workout.increase')}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => bump(1)}
      >
        +
      </button>
    </div>
  );
}
