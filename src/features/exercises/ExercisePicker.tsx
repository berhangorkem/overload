import type { Exercise } from '../../data';

export function ExercisePicker(p: {
  open: boolean;
  title: string;
  excludeIds?: string[];
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}): React.JSX.Element | null {
  if (!p.open) return null;
  return <div>{p.title}</div>;
}
