import type {
  BackupFile, ChangeEvent, DayKey, Exercise, ExerciseHistoryPoint, ExerciseSummary,
  ImportResult, LastPerformance, MuscleGroup, ProgramDay, Settings, WorkoutSession,
} from './types';

export type RepoErrorCode =
  | 'NOT_FOUND' | 'ACTIVE_SESSION_EXISTS' | 'INVALID_BACKUP' | 'VALIDATION' | 'STORAGE';

/** `message` is a stable English identifier for logs and tests (e.g. 'QUOTA_EXCEEDED', 'NAME_DUPLICATE'). It is never shown to the user:
 *  UI text comes from `repoErrorText(t, e)` (§2.4). */
export class RepoError extends Error {
  constructor(public code: RepoErrorCode, message: string) { super(message); this.name = 'RepoError'; }
}

export interface Repository {
  /** Opens storage and seeds on first run. Idempotent. */
  init(): Promise<void>;
  /** Called after every successful write. Returns unsubscribe. */
  subscribe(listener: (e: ChangeEvent) => void): () => void;

  // ---- exercises ----
  listExercises(): Promise<Exercise[]>;                         // non-deleted, sorted by name (tr collation, independent of the UI language: names are data)
  getExercise(id: string): Promise<Exercise | undefined>;
  createExercise(input: { name: string; muscleGroup: MuscleGroup }): Promise<Exercise>; // VALIDATION ('NAME_BLANK' | 'NAME_DUPLICATE') if name blank or duplicate (case/diacritic-insensitive)
  updateExercise(id: string, patch: Partial<Pick<Exercise, 'name' | 'muscleGroup' | 'alternativeIds'>>): Promise<Exercise>;

  // ---- program ----
  getProgram(): Promise<ProgramDay[]>;                          // always 7 days, Monday→Sunday
  getProgramDay(id: DayKey): Promise<ProgramDay>;               // NOT_FOUND impossible after init
  saveProgramDay(day: ProgramDay): Promise<ProgramDay>;         // whole-day replace; sets updatedAt; VALIDATION on bad targets
  resetProgramToSeed(): Promise<void>;                          // restores 7 seed days, re-creates/undeletes seed exercises; sessions untouched

  // ---- sessions ----
  getActiveSession(): Promise<WorkoutSession | undefined>;      // the single status==='in_progress' session
  /** Creates session from the program day (entries + empty sets = targetSets), or empty free session if dayKey null.
   *  Throws ACTIVE_SESSION_EXISTS if one is in progress. date defaults to today (local). */
  startSession(dayKey: DayKey | null, date?: string): Promise<WorkoutSession>;
  getSession(id: string): Promise<WorkoutSession | undefined>;
  /** Full replace. Repository recomputes exerciseIds, sets updatedAt. Works for in_progress and completed. */
  saveSession(session: WorkoutSession): Promise<WorkoutSession>;
  /** Applies finalizeSession() (drops undone sets, status completed, finishedAt=now) and saves. */
  finishSession(id: string): Promise<WorkoutSession>;
  deleteSession(id: string): Promise<void>;                     // soft delete
  /** Completed sessions, newest first (by date then startedAt). */
  listSessions(opts?: { limit?: number; offset?: number }): Promise<WorkoutSession[]>;

  // ---- derived queries (completed, non-deleted sessions only) ----
  getLastPerformance(exerciseId: string, opts?: { excludeSessionId?: string }): Promise<LastPerformance | undefined>;
  getLastPerformances(exerciseIds: string[], opts?: { excludeSessionId?: string }): Promise<Record<string, LastPerformance | undefined>>;
  getExerciseHistory(exerciseId: string): Promise<ExerciseHistoryPoint[]>;  // oldest → newest, one point per session
  getExerciseSummaries(): Promise<ExerciseSummary[]>;            // all non-deleted exercises; sorted lastDate desc, never-done last (by name)

  // ---- settings ----
  getSettings(): Promise<Settings>;                              // merged with DEFAULT_SETTINGS
  updateSettings(patch: Partial<Settings>): Promise<Settings>;   // VALIDATION if patch.language is not in LOCALES

  // ---- backup ----
  exportAll(): Promise<BackupFile>;
  /** Validates + migrates; on success REPLACES all data in one transaction; emits {table:'all'}. INVALID_BACKUP on failure (data untouched). */
  importAll(raw: unknown): Promise<ImportResult>;
  /** Deletes everything and re-seeds. Keeps Settings.language (UI preference, not data); every other setting resets. */
  wipeAll(): Promise<void>;
}
