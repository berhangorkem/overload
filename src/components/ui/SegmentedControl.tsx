import styles from './ui.module.css';

export function SegmentedControl<T extends string>(p: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}): React.JSX.Element {
  return (
    <div className={styles.segmented} role="group" aria-label={p.ariaLabel}>
      {p.options.map((o) => {
        const active = o.value === p.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            className={`${styles.segment} ${active ? styles.segmentActive : ''}`}
            onClick={() => p.onChange(o.value)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
