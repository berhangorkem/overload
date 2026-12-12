import { useT } from '../../i18n';
import { BottomSheet } from './BottomSheet';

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
      {p.message && <p>{p.message}</p>}
      <button type="button" onClick={p.onCancel}>
        {p.cancelLabel ?? t('common.cancel')}
      </button>
      <button type="button" className={p.destructive ? 'btn-danger' : 'btn-primary'} onClick={p.onConfirm}>
        {p.confirmLabel}
      </button>
    </BottomSheet>
  );
}
