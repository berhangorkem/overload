import { useT } from '../../i18n';
import { BottomSheet } from './BottomSheet';
import styles from './ui.module.css';

export function ConfirmSheet(p: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}): React.JSX.Element | null {
  const { t } = useT();
  return (
    <BottomSheet open={p.open} title={p.title} onClose={p.onCancel}>
      {p.message && <p className={styles.confirmMessage}>{p.message}</p>}
      <div className={styles.confirmActions}>
        <button type="button" className="btn btn-secondary btn-lg" onClick={p.onCancel}>
          {p.cancelLabel ?? t('common.cancel')}
        </button>
        <button
          type="button"
          className={`btn btn-lg ${p.destructive ? 'btn-danger' : 'btn-primary'}`}
          onClick={p.onConfirm}
        >
          {p.confirmLabel}
        </button>
      </div>
    </BottomSheet>
  );
}
