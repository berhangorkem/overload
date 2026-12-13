import type { MuscleGroup } from '../../data';

// Shared torso silhouette used by chest / back for a coherent set.
const TORSO = 'M9 3.5 4.5 5.5c-1 4 0 8 2.5 11.5l1 4h8l1-4c2.5-3.5 3.5-7.5 2.5-11.5L15 3.5';

const PATHS: Record<MuscleGroup, React.ReactNode> = {
  // Front torso with pec lines
  chest: (
    <>
      <path d={TORSO} />
      <path d="M6.5 10c1 3.5 3.5 5 5.5 4.5m5.5-4.5c-1 3.5-3.5 5-5.5 4.5" />
      <path d="M12 6.5v8" />
    </>
  ),
  // Head with rounded deltoid caps
  shoulders: (
    <>
      <circle cx="12" cy="4.5" r="2.3" />
      <path d="M2.5 20v-5c0-3.5 2-6 5.5-6h8c3.5 0 5.5 2.5 5.5 6v5" />
      <path d="M8.5 10c-1.5 3-1.5 7 0 10M15.5 10c1.5 3 1.5 7 0 10" />
    </>
  ),
  // Rear torso: spine, traps, lat V-taper
  back: (
    <>
      <path d={TORSO} />
      <path d="M12 7v12" />
      <path d="M9 7c1.5 1.5 4.5 1.5 6 0M7 9.5c.5 3 1.5 5.5 3 7.5M17 9.5c-.5 3-1.5 5.5-3 7.5" />
    </>
  ),
  // Flexed arm: fist up, bulging bicep
  biceps: (
    <>
      <path d="M4 20.5C3 15 3 10 5 6.5c1-2 4-2 5 0 .5 2 0 4-1 5.5" />
      <path d="M9 12c1-5.5 8-7 10.5-1.5 1.5 3 1.5 6 1.5 10" />
      <path d="M4 20.5h17" />
      <path d="M13 12.5c1-1.5 3.5-1.5 4.5 0" />
    </>
  ),
  // Straight arm with horseshoe, pushing down
  triceps: (
    <>
      <path d="M6 3c-1 4-1 8 0 12v6h9V3" />
      <path d="M8.5 7v3a2.5 2.5 0 0 0 5 0V7" />
      <path d="M20 7v10M17.5 14.5 20 17l2.5-2.5" />
    </>
  ),
  // Side leg: quad, knee, calf, foot
  legs: (
    <>
      <path d="M9 3C7 7 7.5 11 9 13.5 9.5 16 9.5 18 9.5 20.5L5 21.5h9.5M15 3c1.5 4 .5 7-.5 9.5 2.5 2.5 2 5.5 0 9" />
    </>
  ),
  // Six-pack grid in torso outline
  abs: (
    <>
      <path d="M8 3h8a3 3 0 0 1 3 3v9a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6V6a3 3 0 0 1 3-3z" />
      <path d="M12 3v18M5 9h14M5.5 14.5h13" />
    </>
  ),
  // Dumbbell
  other: (
    <>
      <path d="M2.5 10v4M5.5 6.5v11M18.5 6.5v11M21.5 10v4M5.5 12h13" />
    </>
  ),
};

export function ExerciseIcon(p: { group: MuscleGroup; size?: number }): React.JSX.Element {
  const size = p.size ?? 24;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flex: '0 0 auto', color: 'var(--accent)' }}
    >
      {PATHS[p.group]}
    </svg>
  );
}
