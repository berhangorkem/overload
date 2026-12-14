import type { Exercise } from '../../data';
import { exerciseLabel } from '../../domain/variants';

/**
 * Exercise name plus a muted "· Dumbbell" suffix (when exerciseLabel says so).
 * The suffix never breaks internally. With `ellipsis` the name truncates on one line and the suffix
 * stays visible next to it.
 */
export function ExerciseName(p: {
  exercise: Exercise | undefined;
  all: Exercise[];
  fallback?: string;
  ellipsis?: boolean;
}): React.JSX.Element {
  if (!p.exercise) return <>{p.fallback ?? ''}</>;
  const { name, equipment } = exerciseLabel(p.exercise, p.all);
  const suffix = equipment && (
    <span className="muted" style={{ whiteSpace: 'nowrap', flex: '0 0 auto' }}>
      {' '}
      · {equipment}
    </span>
  );
  if (p.ellipsis) {
    return (
      <span style={{ display: 'flex', alignItems: 'baseline', minWidth: 0, gap: 4 }}>
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {name}
        </span>
        {suffix}
      </span>
    );
  }
  return (
    <>
      {name}
      {suffix}
    </>
  );
}
