import { createPortal } from 'react-dom';

export function BottomSheet(p: {
  open: boolean;
  title?: string;
  onClose: () => void;
  children: React.ReactNode;
}): React.JSX.Element | null {
  if (!p.open) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={p.title}>
      {p.title && <h2>{p.title}</h2>}
      {p.children}
    </div>,
    document.body,
  );
}
