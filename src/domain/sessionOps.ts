import type {
  Exercise,
  ISODateTime,
  LocalDate,
  ProgramDay,
  SessionEntry,
  SetLog,
  WorkoutSession,
} from '../data/types';
import { newId } from './ids';

export function newSet(partial?: Partial<SetLog>): SetLog {
  return { id: newId(), weightKg: null, reps: null, done: false, doneAt: null, ...partial };
}

function emptySets(n: number): SetLog[] {
  return Array.from({ length: Math.max(0, n) }, () => newSet());
}

function mapEntry(
  s: WorkoutSession,
  entryId: string,
  fn: (e: SessionEntry) => SessionEntry,
): WorkoutSession {
  return { ...s, entries: s.entries.map((e) => (e.id === entryId ? fn(e) : e)) };
}

export function addSet(s: WorkoutSession, entryId: string, partial?: Partial<SetLog>): WorkoutSession {
  return mapEntry(s, entryId, (e) => ({ ...e, sets: [...e.sets, newSet(partial)] }));
}

/** Insert a warm-up set after the last existing warm-up set (before all working sets). */
export function addWarmupSet(s: WorkoutSession, entryId: string): WorkoutSession {
  return mapEntry(s, entryId, (e) => {
    let last = -1;
    e.sets.forEach((x, i) => {
      if (x.warmup === true) last = i;
    });
    const prev = last >= 0 ? e.sets[last] : null;
    const set = newSet({ warmup: true, weightKg: prev?.weightKg ?? null, reps: prev?.reps ?? null });
    const sets = [...e.sets];
    sets.splice(last + 1, 0, set);
    return { ...e, sets };
  });
}

export function updateSet(
  s: WorkoutSession,
  entryId: string,
  setId: string,
  patch: Partial<SetLog>,
): WorkoutSession {
  return mapEntry(s, entryId, (e) => ({
    ...e,
    sets: e.sets.map((set) => {
      if (set.id !== setId) return set;
      const next: SetLog = { ...set, ...patch };
      if (patch.done === true && next.doneAt === null) next.doneAt = new Date().toISOString();
      else if (patch.done === false) next.doneAt = null;
      return next;
    }),
  }));
}

export function removeSet(s: WorkoutSession, entryId: string, setId: string): WorkoutSession {
  return mapEntry(s, entryId, (e) => ({ ...e, sets: e.sets.filter((x) => x.id !== setId) }));
}

export function addEntry(
  s: WorkoutSession,
  exercise: Pick<Exercise, 'id'>,
  targets?: Partial<Pick<SessionEntry, 'targetSets' | 'repMin' | 'repMax' | 'intensity'>>,
): WorkoutSession {
  const targetSets = targets?.targetSets ?? 3;
  const entry: SessionEntry = {
    id: newId(),
    exerciseId: exercise.id,
    programItemId: null,
    source: 'added',
    originalExerciseId: null,
    targetSets,
    repMin: targets?.repMin ?? 8,
    repMax: targets?.repMax ?? 12,
    intensity: targets?.intensity ?? '',
    note: '',
    sets: emptySets(targetSets),
  };
  return { ...s, entries: [...s.entries, entry] };
}

export function swapEntryExercise(
  s: WorkoutSession,
  entryId: string,
  newExerciseId: string,
): WorkoutSession {
  return mapEntry(s, entryId, (e) => ({
    ...e,
    exerciseId: newExerciseId,
    source: 'swap',
    originalExerciseId: e.originalExerciseId ?? e.exerciseId,
    note: '',
    sets: emptySets(e.targetSets),
  }));
}

export function removeEntry(s: WorkoutSession, entryId: string): WorkoutSession {
  return { ...s, entries: s.entries.filter((e) => e.id !== entryId) };
}

export function moveEntry(s: WorkoutSession, entryId: string, dir: -1 | 1): WorkoutSession {
  const i = s.entries.findIndex((e) => e.id === entryId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= s.entries.length) return s;
  const entries = [...s.entries];
  [entries[i], entries[j]] = [entries[j], entries[i]];
  return { ...s, entries };
}

export function setEntryNote(s: WorkoutSession, entryId: string, note: string): WorkoutSession {
  return mapEntry(s, entryId, (e) => ({ ...e, note }));
}

export function finalizeSession(s: WorkoutSession, nowIso: ISODateTime): WorkoutSession {
  return {
    ...s,
    status: 'completed',
    finishedAt: s.finishedAt ?? nowIso,
    entries: s.entries.map((e) => ({ ...e, sets: e.sets.filter((x) => x.done) })),
  };
}

export function buildSessionFromDay(
  day: ProgramDay | null,
  date: LocalDate,
  nowIso: ISODateTime,
): WorkoutSession {
  const entries: SessionEntry[] = (day?.items ?? []).map((it) => ({
    id: newId(),
    exerciseId: it.exerciseId,
    programItemId: it.id,
    source: 'program',
    originalExerciseId: null,
    targetSets: it.targetSets,
    repMin: it.repMin,
    repMax: it.repMax,
    intensity: it.intensity,
    note: '',
    sets: emptySets(it.targetSets),
  }));
  return {
    id: newId(),
    date,
    dayKey: day?.id ?? null,
    title: day?.title.trim() || null,
    status: 'in_progress',
    startedAt: nowIso,
    finishedAt: null,
    note: '',
    entries,
    exerciseIds: [...new Set(entries.map((e) => e.exerciseId))],
    updatedAt: nowIso,
    deletedAt: null,
  };
}
