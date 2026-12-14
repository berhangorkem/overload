import type {
  BackupFile, ChangeEvent, DayKey, Equipment, Exercise, ExerciseHistoryPoint, ExerciseSummary,
  ImportResult, LastPerformance, MuscleGroup, ProgramDay, Settings, WorkoutSession,
} from './types';

export type RepoErrorCode =
  | 'NOT_FOUND' | 'ACTIVE_SESSION_EXISTS' | 'INVALID_BACKUP' | 'VALIDATION' | 'STORAGE';

/** `message` is a stable English identifier for logs and tests (e.g. 'QUOTA_EXCEEDED', 'NAME_DUPLICATE'). It is never shown to the user:
 *  UI text comes from `repoErrorText(t, e)` (§2.4). */
export class RepoError extends Error {
  constructor(public code: RepoErrorCode, message: string) { super(message); this.name = 'RepoError'; }
}

/** Input of createExercise. `family`/`equipment` optional (§12.1). */
export interface ExerciseInput {
  name: string;
  muscleGroup: MuscleGroup;
  family?: string;       // non-empty after trim, ≤ 60 chars, else VALIDATION 'INVALID_FAMILY'
  equipment?: Equipment; // one of EQUIPMENT, else VALIDATION 'INVALID_EQUIPMENT'
}

/** Patch of updateExercise. `undefined` = unchanged; `null` clears family/equipment. */
export type ExercisePatch = Partial<Pick<Exercise, 'name' | 'muscleGroup' | 'alternativeIds'>> & {
  family?: string | null;
  equipment?: Equipment | null;
};

export interface Repository {
  /** Opens storage and seeds on first run. Idempotent. */
  init(): Promise<void>;
  /** Called after every successful write. Returns unsubscribe. */
  subscribe(listener: (e: ChangeEvent) => void): () => void;

  // ---- exercises ----
  listExercises(): Promise<Exercise[]>;                         // non-deleted, sorted by name (tr collation, independent of the UI language: names are data)
  getExercise(id: string): Promise<Exercise | undefined>;
  /** VALIDATION ('NAME_BLANK' | 'NAME_DUPLICATE' | 'INVALID_FAMILY' | 'INVALID_EQUIPMENT'). A name is a duplicate when another
   *  live exercise has the same name (case/diacritic-insensitive), unless both have an equipment and the equipments
   *  differ (equipment variants share a name, §12). */
  createExercise(input: ExerciseInput): Promise<Exercise>;
  updateExercise(id: string, patch: ExercisePatch): Promise<Exercise>;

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
