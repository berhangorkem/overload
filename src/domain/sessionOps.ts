import type {
  Exercise,
  LocalDate,
  ISODateTime,
  ProgramDay,
  SessionEntry,
  SetLog,
  WorkoutSession,
} from '../data/types';

export function newSet(_partial?: Partial<SetLog>): SetLog {
  throw new Error('TODO');
}
export function addSet(
  _s: WorkoutSession,
  _entryId: string,
  _partial?: Partial<SetLog>,
): WorkoutSession {
  throw new Error('TODO');
}
export function updateSet(
  _s: WorkoutSession,
  _entryId: string,
  _setId: string,
  _patch: Partial<SetLog>,
): WorkoutSession {
  throw new Error('TODO');
}
export function removeSet(_s: WorkoutSession, _entryId: string, _setId: string): WorkoutSession {
  throw new Error('TODO');
}
export function addEntry(
  _s: WorkoutSession,
  _exercise: Pick<Exercise, 'id'>,
  _targets?: Partial<Pick<SessionEntry, 'targetSets' | 'repMin' | 'repMax' | 'intensity'>>,
): WorkoutSession {
  throw new Error('TODO');
}
export function swapEntryExercise(
  _s: WorkoutSession,
  _entryId: string,
  _newExerciseId: string,
): WorkoutSession {
  throw new Error('TODO');
}
export function removeEntry(_s: WorkoutSession, _entryId: string): WorkoutSession {
  throw new Error('TODO');
}
export function moveEntry(_s: WorkoutSession, _entryId: string, _dir: -1 | 1): WorkoutSession {
  throw new Error('TODO');
}
export function setEntryNote(_s: WorkoutSession, _entryId: string, _note: string): WorkoutSession {
  throw new Error('TODO');
}
export function finalizeSession(_s: WorkoutSession, _nowIso: ISODateTime): WorkoutSession {
  throw new Error('TODO');
}
export function buildSessionFromDay(
  _day: ProgramDay | null,
  _date: LocalDate,
  _nowIso: ISODateTime,
): WorkoutSession {
  throw new Error('TODO');
}
