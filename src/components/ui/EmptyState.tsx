import styles from './ui.module.css';

export function EmptyState(p: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className={styles.empty}>
      <h2 className={styles.emptyTitle}>{p.title}</h2>
      {p.description && <p className={styles.emptyDesc}>{p.description}</p>}
      {p.action}
    </div>
  );
}
