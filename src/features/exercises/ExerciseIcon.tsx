import type { MuscleGroup } from '../../data';

const PATHS: Record<MuscleGroup, React.ReactNode> = {
  chest: (
    <>
      <path d="M3 8c3-2 6-2 9 1 3-3 6-3 9-1v4c-2 4-6 5-9 2-3 3-7 2-9-2z" />
      <path d="M12 9v7" />
    </>
  ),
  shoulders: (
    <>
      <circle cx="12" cy="6" r="2.5" />
      <path d="M3 20v-3c0-3 3-5 9-5s9 2 9 5v3" />
    </>
  ),
  back: (
    <>
      <path d="M4 4l8 4 8-4v6l-5 10H9L4 10z" />
      <path d="M12 8v12" />
    </>
  ),
  biceps: (
    <>
      <path d="M4 18c0-6 3-10 9-10h3v4c0 3-2 5-5 5-3 0-3 2-7 1z" />
      <path d="M16 8V5" />
    </>
  ),
  triceps: (
    <>
      <path d="M20 18c0-6-3-10-9-10H8v4c0 3 2 5 5 5 3 0 3 2 7 1z" />
      <path d="M8 8V5" />
    </>
  ),
  legs: (
    <>
      <path d="M8 3h8l-1 8-1 10h-3l-1-10z" />
      <path d="M12 11V3" />
    </>
  ),
  abs: (
    <>
      <rect x="6" y="3" width="12" height="18" rx="3" />
      <path d="M12 3v18M6 9h12M6 15h12" />
    </>
  ),
  other: (
    <>
      <path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12" />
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
      strokeWidth="1.6"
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
