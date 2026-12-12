import { useSyncExternalStore } from 'react';
import { getToasts, subscribeToasts } from './toast';
import styles from './ui.module.css';

export function ToastHost(): React.JSX.Element {
  const items = useSyncExternalStore(subscribeToasts, getToasts, getToasts);
  return (
    <div className={styles.toastHost} aria-live="polite" role="status">
      {items.map((i) => (
        <div
          key={i.id}
          className={[
            styles.toast,
            i.kind === 'success' ? styles.toastSuccess : '',
            i.kind === 'error' ? styles.toastError : '',
          ].join(' ')}
        >
          {i.message}
        </div>
      ))}
    </div>
  );
}
