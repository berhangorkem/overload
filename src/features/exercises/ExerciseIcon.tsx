import type { MuscleGroup } from '../../data';

const PATHS: Record<MuscleGroup, React.ReactNode> = {
  // Front bust: neck, sloped shoulders, arms down, two pec plates
  chest: (
    <>
      <path d="M9.5 3v2L5 6.5C3.8 7 3 8.2 3 9.5V15M14.5 3v2L19 6.5c1.2.5 2 1.7 2 3V15" />
      <path d="M6 8.5c0 3.5 1.8 5.5 4.5 5.5H12V7.5M18 8.5c0 3.5-1.8 5.5-4.5 5.5H12" />
      <path d="M6.5 16.5V21M17.5 16.5V21" />
    </>
  ),
  // Overhead press: bar above head, arms up, delts framing the head
  shoulders: (
    <>
      <path d="M3 3h18" />
      <path d="M5.5 3v5.5c0 2 1.5 3.5 3.5 3.5h6c2 0 3.5-1.5 3.5-3.5V3" />
      <circle cx="12" cy="7.75" r="2" />
      <path d="M9 12v8.5M15 12v8.5" />
    </>
  ),
  // Rear torso: wide lats tapering to a narrow waist, spine, lat sweep
  back: (
    <>
      <path d="M9.5 3v2L5 6.5C3.8 7 3 8.2 3 9.5c0 1.5 1 2.5 2.5 3L9 21h6l3.5-8.5c1.5-.5 2.5-1.5 2.5-3 0-1.3-.8-2.5-2-3L14.5 5V3" />
      <path d="M12 6.5V21" />
      <path d="M7.5 9.5c1.2 1.6 2.7 2.6 4.5 3 1.8-.4 3.3-1.4 4.5-3" />
    </>
  ),
  // Flexed arm: horizontal upper arm with bicep peak, forearm up, fist
  biceps: (
    <>
      <path d="M3 12.5c2.5-3.5 8-4.5 10.5-.5" />
      <path d="M13.5 12V7.5" />
      <path d="M3 19h13.5c2.2 0 3.5-1.4 3.5-3.5V7.5" />
      <path d="M12.5 7.5c0-2.4 1.6-4 4-4s4 1.6 4 4z" />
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
  // Front view of both legs: hip line, bulging quads, knees, calves, feet
  legs: (
    <>
      <path d="M6 3h12" />
      <path d="M6 3C4.5 6 4.6 10 6.5 13c-.7 2.5-.6 5 .2 8M18 3c1.5 3 1.4 7-.5 10 .7 2.5.6 5-.2 8" />
      <path d="M4.5 21h5.8c.7-2.8.9-5.5.3-8 0-2 .5-3.7 1.4-5.5.9 1.8 1.4 3.5 1.4 5.5-.6 2.5-.4 5.2.3 8h5.8" />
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
