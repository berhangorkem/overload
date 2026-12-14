import type { Locale } from '../i18n/locale';

// ---------- primitives ----------
export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const DAY_KEYS: readonly DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
/** Full ISO timestamp, e.g. new Date().toISOString() */
export type ISODateTime = string;
/** Local calendar date 'YYYY-MM-DD' in device time zone */
export type LocalDate = string;

export type MuscleGroup =
  | 'chest' | 'shoulders' | 'back' | 'biceps' | 'triceps' | 'legs' | 'abs' | 'other';

/** Equipment of an exercise variant (§12). Order here is the canonical display order. */
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'smith' | 'cable' | 'bodyweight';
export const EQUIPMENT: readonly Equipment[] = ['barbell', 'dumbbell', 'machine', 'smith', 'cable', 'bodyweight'];

/** Present on every synced record; enables future sync (last-write-wins + tombstones). */
export interface SyncMeta {
  updatedAt: ISODateTime;
  deletedAt: ISODateTime | null; // soft delete (tombstone); repositories never return deleted rows
}

// ---------- stored entities ----------
export interface Exercise extends SyncMeta {
  id: string;            // seed: kebab-case slug; user-created: uuid
  name: string;
  muscleGroup: MuscleGroup;
  createdAt: ISODateTime;
  /** Ids of alternative exercises (missing = []). */
  alternativeIds?: string[];
  /** Movement key shared by equipment variants (e.g. 'incline-press'). Absent = no family. */
  family?: string;
  /** Equipment of this variant. Absent = unspecified. For 'bodyweight', weightKg means added weight (0 allowed). */
  equipment?: Equipment;
}

export interface ProgramItem {
  id: string;            // seed: `${dayKey}-${n}` e.g. 'mon-1'; new: uuid
  exerciseId: string;
  targetSets: number;    // >= 1
  repMin: number;        // >= 1
  repMax: number;        // >= repMin
  intensity: string;     // free text: 'RIR 1' | 'Failure' | 'RIR 1-Failure' | 'RIR 1-2' | '' ...
  note: string;          // '' if none
}

export interface ProgramDay extends SyncMeta {
  id: DayKey;
  weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7; // ISO weekday, Monday = 1
  title: string;          // user data, never translated, e.g. 'Göğüs / Omuz / Triceps'. '' = no custom title (seed rest days) → render with dayTitle(day, locale)
  isRest: boolean;
  items: ProgramItem[];   // ordered
}

export interface SetLog {
  id: string;
  weightKg: number | null; // null = not entered yet; 0 allowed
  reps: number | null;     // null = not entered yet
  done: boolean;           // only done sets count in any calculation
  doneAt: ISODateTime | null;
  warmup?: boolean;        // absent/false = working set; true = warm-up (never counted anywhere)
}

export type EntrySource = 'program' | 'swap' | 'added';

export interface SessionEntry {
  id: string;
  exerciseId: string;
  programItemId: string | null;     // link to the program item it came from (null for 'added')
  source: EntrySource;
  originalExerciseId: string | null; // set when source === 'swap'
  // targets are SNAPSHOTTED at session start so later program edits don't rewrite history
  targetSets: number;
  repMin: number;
  repMax: number;
  intensity: string;
  note: string;
  sets: SetLog[];
}

export type SessionStatus = 'in_progress' | 'completed';

export interface WorkoutSession extends SyncMeta {
  id: string;               // uuid
  date: LocalDate;
  dayKey: DayKey | null;    // null = free workout
  title: string | null;     // snapshot of the program day title (user data, never translated). null = none (free workout, or a day with an empty title). NEVER persist a translated string here → render with sessionTitle(session, locale)
  status: SessionStatus;
  startedAt: ISODateTime;
  finishedAt: ISODateTime | null;
  note: string;
  entries: SessionEntry[];  // ordered
  exerciseIds: string[];    // DERIVED: unique entries[].exerciseId; maintained by repository on save
}

export interface Settings {
  weightIncrementKg: number;               // default 2.5; allowed 1 | 1.25 | 2.5 | 5
  lastExportAt: ISODateTime | null;
  installHintDismissedAt: ISODateTime | null;
  seedVersion: number;                     // 0 = never seeded
  language: Locale;                        // 'tr' | 'en'; UI language, default 'tr' (§2.4)
  restSeconds: number;                     // default rest timer, 30..600 step 15, default 120
}

export const DEFAULT_SETTINGS: Settings = {
  weightIncrementKg: 2.5,
  lastExportAt: null,
  installHintDismissedAt: null,
  seedVersion: 0,
  language: 'tr',
  restSeconds: 120,
};

/** Physical row in the settings table */
export interface SettingRow {
  key: keyof Settings;
  value: unknown;
  updatedAt: ISODateTime;
}

// ---------- derived (never stored) ----------
export interface PerformedSet { weightKg: number; reps: number; }

export interface LastPerformance {
  sessionId: string;
  date: LocalDate;
  sets: PerformedSet[]; // done sets of that exercise in that session, in order (merged if exercise appeared twice)
  note: string;         // entry note(s), joined with ' · '
}

export interface EntryMetrics {
  setCount: number;
  totalReps: number;
  topWeightKg: number;    // max weight among done sets (0 if none)
  topWeightReps: number;  // reps of the top-weight set (max reps among ties)
  bestE1RM: number;       // max Epley over done sets
  volumeKg: number;       // Σ weight × reps
}

export interface ExerciseHistoryPoint extends EntryMetrics {
  sessionId: string;
  date: LocalDate;
  startedAt: ISODateTime;
  sets: PerformedSet[];
  note: string;
}

export type PRKind = 'maxWeight' | 'maxE1RM' | 'maxVolume';

export interface PersonalRecord {
  exerciseId: string;
  kind: PRKind;
  value: number;   // kg (weight / e1RM / volume)
  weightKg: number; // for maxWeight/maxE1RM: the set's weight; for maxVolume: top weight that session
  reps: number;     // for maxWeight/maxE1RM: the set's reps; for maxVolume: total reps
  date: LocalDate;
  sessionId: string;
}

export type ExerciseRecords = Partial<Record<PRKind, PersonalRecord>>;

export interface ExerciseSummary {
  exercise: Exercise;
  sessionCount: number;        // completed sessions with ≥1 done set of this exercise
  lastDate: LocalDate | null;
  records: ExerciseRecords;
}

export interface ProgressionHint {
  kind: 'increase';
  currentKg: number;
  suggestedKg: number;
}

export interface SessionStats {
  exerciseCount: number;  // entries with ≥1 done set
  setCount: number;
  volumeKg: number;
  durationMin: number | null; // null if not finished
}

// ---------- backup ----------
export const BACKUP_APP_ID = 'overload';
export const BACKUP_FORMAT_VERSION = 1;

export interface BackupFileV1 {
  app: typeof BACKUP_APP_ID;
  formatVersion: 1;
  exportedAt: ISODateTime;
  dbSchemaVersion: number;
  data: {
    exercises: Exercise[];      // including soft-deleted
    programDays: ProgramDay[];
    sessions: WorkoutSession[];
    settings: Settings;
  };
}
export type BackupFile = BackupFileV1;

export interface ImportResult { exercises: number; programDays: number; sessions: number; }

// ---------- change notification ----------
export type ChangeTable = 'exercises' | 'programDays' | 'sessions' | 'settings' | 'all';
export interface ChangeEvent { table: ChangeTable; }
