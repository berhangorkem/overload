# SPEC.md — Antrenman Defteri (Personal Fitness Tracking PWA)

> Status: v1 spec, written to be built by 4 implementation agents in parallel (packages A–D), after a short bootstrap step (Phase 0).
> Language: code, identifiers and comments are in English. **Every user-visible string is in Turkish.**
> The project folder is currently empty.

---

## 0. Glossary and global rules

- **App name:** `Antrenman Defteri` (short name `Antrenman`). Repo / package name: `antrenman-defteri`.
- **Exercise**: a movement with a stable id (for example `lateral-raise`). All history is keyed by `exerciseId`, so Lateral Raise on Monday and Friday share one history.
- **Program day**: one of the 7 weekdays, holding an ordered list of **program items** (exercise + target sets, rep range, intensity note).
- **Session**: one logged workout. Each session holds **entries**, one per exercise performed, and each entry holds **sets**.
- **RIR**: reps in reserve. "Failure" means training to failure. The intensity note is free text that is shown, not interpreted.
- **e1RM**: estimated 1-rep max, using the Epley formula. Turkish label: **"Tahmini 1TM"**.
- **Volume**: Σ weightKg × reps over completed sets.

**Rules for every agent (these are hard rules):**
1. Edit only the files your package owns (§6). If you need something from another package, code against the contract in this spec. Do not edit their file.
2. Do not change `package.json` or the lockfile, and do not run `npm install <pkg>`. If a dependency is missing, report it to the lead.
3. Do not run repo-wide formatters (`prettier --write .`, `eslint --fix .`). Format only your own files.
4. If a typecheck error is in a file you don't own, ignore it.
5. If you use git, commit only your own files.
6. Use relative imports (no path aliases).
7. Write all UI strings inline in Turkish. Use the terms in the glossary in §4.6 so wording is consistent across packages.

---

## 1. Stack and hosting decision

### 1.1 Stack

| Concern | Choice | Rationale |
|---|---|---|
| Build | **Vite** (latest stable major) + **TypeScript** (strict) | Fast, standard, static output |
| UI | **React 19** | Matches the request; agents know it well |
| Routing | **react-router-dom v7, `HashRouter`** | GitHub Pages has no SPA rewrites. Hash routes need no 404 hack, work offline from the precached `index.html`, and work on any host or base path |
| Storage | **Dexie 4** (IndexedDB) | Small, has good typings, versioned schema migrations, multiEntry indexes |
| Charts | **No library. A hand-written SVG `LineChart` component** (~150 LOC, package C) | The data is small: one series, tens to hundreds of points. This saves about 60 KB gz compared with Chart.js, gives full control over touch behavior, and needs no canvas or DPI handling. Chart.js would be overkill here |
| PWA | **vite-plugin-pwa** (`generateSW`, `registerType: 'prompt'`) + **@vite-pwa/assets-generator** (dev) for icons | Standard tooling; icons are generated from one SVG |
| Styling | Plain global CSS (tokens + utility classes, owned by D) + **CSS Modules** per feature | No extra dependencies; files are isolated per package |
| Tests | **Vitest** + **fake-indexeddb** | Fast; lets the Dexie repository be tested in Node |
| Validation | Hand-written type guards (no zod) | Keeps dependencies minimal |

Runtime dependencies: `react`, `react-dom`, `react-router-dom`, `dexie`. No others.
Dev dependencies: `typescript`, `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `@vite-pwa/assets-generator`, `vitest`, `fake-indexeddb`, `@types/react`, `@types/react-dom`.

Use Node 22 LTS locally and in CI.

### 1.2 Hosting: **GitHub Pages** (deployed with GitHub Actions)

- **Free with no usage-based pausing.** Netlify's free tier moved to a credit model in 2025 and pauses sites that run out of credits. Vercel Hobby is limited to non-commercial use and also pauses on overuse. GitHub Pages' soft limits (1 GB site, 100 GB/month) are irrelevant for one user.
- **Longevity.** GitHub Pages has been stable since 2008. The code is already on GitHub, so there is no extra account or vendor.
- **The origin must never change.** IndexedDB is stored per origin. Moving the app to another host or domain starts with an empty database, and the only way across is export/import. Pick the URL once and keep it: `https://<username>.github.io/antrenman-defteri/`.
- **Shared-origin caveat.** All of a user's GitHub Pages project sites share the origin `<username>.github.io`. This is acceptable because they are all the user's own sites. The IndexedDB name `antrenman-defteri` is unique, and the service worker scope is limited to `/antrenman-defteri/`.
- **Equivalent alternative: Cloudflare Pages.** It gives the app its own origin `antrenman-defteri.pages.dev`, unlimited static bandwidth, and needs `BASE_PATH=/`. Choose it if the user prefers its own origin. The code does not change, only `BASE_PATH`.

**Consequences of the base path (all handled in `vite.config.ts`, package D):**
- `base = process.env.BASE_PATH ?? '/'`. The CI workflow sets `BASE_PATH=/antrenman-defteri/`. Local dev uses `/`.
- Manifest `scope`, `start_url` and `id` are all set to `base`.
- The service worker is registered at `${base}sw.js`, so its scope is the base path.
- Asset references in `index.html` (icons) use paths relative to the base. Write them as `%BASE_URL%`-free relative hrefs like `href="favicon.ico"`, or let Vite rewrite them.
- HashRouter means route paths never touch the server path.

---

## 2. Data model

### 2.1 `src/data/types.ts` (FIXED CONTRACT. Phase 0 writes it verbatim. Package A owns it afterwards; changes need lead approval.)

```ts
// ---------- primitives ----------
export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const DAY_KEYS: readonly DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
/** Full ISO timestamp, e.g. new Date().toISOString() */
export type ISODateTime = string;
/** Local calendar date 'YYYY-MM-DD' in device time zone */
export type LocalDate = string;

export type MuscleGroup =
  | 'chest' | 'shoulders' | 'back' | 'biceps' | 'triceps' | 'legs' | 'abs' | 'other';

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
  title: string;          // e.g. 'Göğüs / Omuz / Triceps'
  isRest: boolean;
  items: ProgramItem[];   // ordered
}

export interface SetLog {
  id: string;
  weightKg: number | null; // null = not entered yet; 0 allowed
  reps: number | null;     // null = not entered yet
  done: boolean;           // only done sets count in any calculation
  doneAt: ISODateTime | null;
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
  dayKey: DayKey | null;    // null = free workout ("Serbest antrenman")
  title: string;            // snapshot of day title or 'Serbest antrenman'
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
}

export const DEFAULT_SETTINGS: Settings = {
  weightIncrementKg: 2.5,
  lastExportAt: null,
  installHintDismissedAt: null,
  seedVersion: 0,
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
export const BACKUP_APP_ID = 'antrenman-defteri';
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
```

### 2.2 Dexie schema (`src/data/db.ts`, package A)

```ts
export const DB_NAME = 'antrenman-defteri';
export const DB_SCHEMA_VERSION = 1;

class AppDB extends Dexie {
  exercises!: Table<Exercise, string>;
  programDays!: Table<ProgramDay, DayKey>;
  sessions!: Table<WorkoutSession, string>;
  settings!: Table<SettingRow, keyof Settings>;
  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores({
      exercises:   'id, name, updatedAt',
      programDays: 'id, weekday, updatedAt',
      sessions:    'id, date, status, startedAt, *exerciseIds, updatedAt',
      settings:    'key',
    });
  }
}
```
- `*exerciseIds` is a multiEntry index. It gives the "all sessions containing exercise X" lookup that last-performance, history and PRs depend on.
- Entries and sets are embedded in the session document. This keeps saves atomic, matches a future document-style sync, and is small enough: about 200 sessions a year, each a few KB.

**Migration policy:**
- Never edit an existing `this.version(n)` block. Add `this.version(n+1).stores({...changed tables only...}).upgrade(tx => ...)` and bump `DB_SCHEMA_VERSION`.
- Backup format is versioned separately (`formatVersion`). `src/data/backup.ts` has `migrateBackup(raw): BackupFile`, a chain of `v1→v2→…` functions. Import always runs `migrateBackup` first.
- **Seed versioning:** `Settings.seedVersion`. On `init()`, if `seedVersion === 0` and `exercises` is empty, write the seed in one transaction and set `seedVersion = SEED_VERSION (1)`. Later seed changes never overwrite user data automatically. The only overwrite is the explicit `resetProgramToSeed()`.

### 2.3 Sync-readiness (later phase, not built in v1)
- All ids are strings: uuid via `crypto.randomUUID()` with a fallback, or seed slugs.
- Every record has `updatedAt` and `deletedAt`. Deletes are soft (`deletedAt` set) for exercises and sessions. Program days are never deleted.
- The UI only talks to the `Repository` interface and listens through `subscribe()`. A future `SupabaseSyncRepository` can wrap `DexieRepository`: local writes first, then a background push/pull with last-write-wins on `updatedAt`, then `emit({table:'all'})`. No UI change is needed.

---

## 3. Data layer contracts

### 3.1 `src/data/repository.ts` (FIXED CONTRACT. Phase 0 writes it verbatim. Owned by A.)

```ts
import type {
  BackupFile, ChangeEvent, DayKey, Exercise, ExerciseHistoryPoint, ExerciseSummary,
  ImportResult, LastPerformance, MuscleGroup, ProgramDay, Settings, WorkoutSession,
} from './types';

export type RepoErrorCode =
  | 'NOT_FOUND' | 'ACTIVE_SESSION_EXISTS' | 'INVALID_BACKUP' | 'VALIDATION' | 'STORAGE';

export class RepoError extends Error {
  constructor(public code: RepoErrorCode, message: string) { super(message); this.name = 'RepoError'; }
}

export interface Repository {
  /** Opens storage and seeds on first run. Idempotent. */
  init(): Promise<void>;
  /** Called after every successful write. Returns unsubscribe. */
  subscribe(listener: (e: ChangeEvent) => void): () => void;

  // ---- exercises ----
  listExercises(): Promise<Exercise[]>;                         // non-deleted, sorted by name (tr collation)
  getExercise(id: string): Promise<Exercise | undefined>;
  createExercise(input: { name: string; muscleGroup: MuscleGroup }): Promise<Exercise>; // VALIDATION if name blank or duplicate (case/diacritic-insensitive)
  updateExercise(id: string, patch: Partial<Pick<Exercise, 'name' | 'muscleGroup'>>): Promise<Exercise>;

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
  updateSettings(patch: Partial<Settings>): Promise<Settings>;

  // ---- backup ----
  exportAll(): Promise<BackupFile>;
  /** Validates + migrates; on success REPLACES all data in one transaction; emits {table:'all'}. INVALID_BACKUP on failure (data untouched). */
  importAll(raw: unknown): Promise<ImportResult>;
  /** Deletes everything and re-seeds. */
  wipeAll(): Promise<void>;
}
```

### 3.2 `src/data/index.ts` and React glue (owned by A, signatures FIXED)

```ts
// src/data/index.ts
export * from './types';
export * from './repository';
export { createRepository } from './createRepository';
export { RepositoryProvider, useRepository } from './RepositoryContext';
export { useRepoQuery } from './hooks';
export { requestPersistentStorage, getStorageStatus } from './storagePersistence';
export type { StorageStatus } from './storagePersistence';

// src/data/createRepository.ts
/** kind defaults to import.meta.env.VITE_REPO === 'memory' ? 'memory' : 'dexie'. Calls init() before resolving. */
export function createRepository(kind?: 'dexie' | 'memory'): Promise<Repository>;

// src/data/RepositoryContext.tsx
export function RepositoryProvider(props: { repo: Repository; children: React.ReactNode }): JSX.Element;
export function useRepository(): Repository; // throws if no provider

// src/data/hooks.ts
export interface RepoQueryResult<T> { data: T | undefined; loading: boolean; error: unknown; reload: () => void; }
/** Runs fn(repo) on mount, when deps change, and on every repo change event (any table).
 *  Ignores stale responses (race-safe). Keeps previous data while reloading (no flicker). */
export function useRepoQuery<T>(fn: (repo: Repository) => Promise<T>, deps: React.DependencyList): RepoQueryResult<T>;

// src/data/storagePersistence.ts
export interface StorageStatus {
  supported: boolean;          // navigator.storage?.persist exists
  persisted: boolean;          // navigator.storage.persisted()
  usageBytes: number | null;   // estimate()
  quotaBytes: number | null;
}
export function requestPersistentStorage(): Promise<boolean>; // safe no-op → false when unsupported
export function getStorageStatus(): Promise<StorageStatus>;
```

### 3.3 Pure domain functions (owned by A, signatures FIXED, unit tested)

`src/domain/calc.ts`
```ts
export function epley1RM(weightKg: number, reps: number): number;
// reps <= 0 or weight <= 0 → 0; reps === 1 → weight; else weight * (1 + reps / 30). Unrounded.
export function doneSets(sets: SetLog[]): PerformedSet[];   // done && weightKg!==null && reps!==null && reps>=1
export function metricsForSets(sets: PerformedSet[]): EntryMetrics; // empty → all zeros
export function entryMetrics(entry: SessionEntry): EntryMetrics;    // metricsForSets(doneSets(entry.sets))
export function sessionStats(session: WorkoutSession): SessionStats;
export function progressionHint(
  last: PerformedSet[], targetSets: number, repMax: number, incrementKg: number,
): ProgressionHint | null;
// Rule: last.length >= targetSets AND every set reps >= repMax → { increase, currentKg: max weight, suggestedKg: max weight + incrementKg }
// otherwise null. Empty → null.
export function computeRecords(exerciseId: string, history: ExerciseHistoryPoint[]): ExerciseRecords;
// maxWeight: highest single-set weight (tie → more reps; still tied → earliest)
// maxE1RM: highest set e1RM (tie → earliest); maxVolume: highest session volume (tie → earliest)
// No points with done sets → {}
export function findNewRecords(previous: ExerciseRecords, point: ExerciseHistoryPoint): PersonalRecord[];
// A record counts as new only if `previous[kind]` exists AND point's value > previous value (strict).
// (First-ever session of an exercise yields no "new record" noise.)
export function roundToStep(kg: number, step: number): number; // nearest multiple, 2 decimals max
```

`src/domain/sessionOps.ts`: immutable helpers. Each returns a NEW session and never mutates. The UI applies one, then calls `repo.saveSession`.
```ts
export function newSet(partial?: Partial<SetLog>): SetLog;
export function addSet(s: WorkoutSession, entryId: string, partial?: Partial<SetLog>): WorkoutSession;
export function updateSet(s: WorkoutSession, entryId: string, setId: string, patch: Partial<SetLog>): WorkoutSession;
// when patch.done becomes true and doneAt null → doneAt = now; when done → false → doneAt = null
export function removeSet(s: WorkoutSession, entryId: string, setId: string): WorkoutSession;
export function addEntry(s: WorkoutSession, exercise: Pick<Exercise,'id'>, targets?: Partial<Pick<SessionEntry,'targetSets'|'repMin'|'repMax'|'intensity'>>): WorkoutSession;
// defaults: targetSets 3, repMin 8, repMax 12, intensity ''; source 'added'; creates targetSets empty sets; appended at end
export function swapEntryExercise(s: WorkoutSession, entryId: string, newExerciseId: string): WorkoutSession;
// keeps targets; source 'swap'; originalExerciseId = previous (keep the FIRST original if swapped twice);
// resets sets to targetSets empty sets; note cleared
export function removeEntry(s: WorkoutSession, entryId: string): WorkoutSession;
export function moveEntry(s: WorkoutSession, entryId: string, dir: -1 | 1): WorkoutSession; // no-op at edges
export function setEntryNote(s: WorkoutSession, entryId: string, note: string): WorkoutSession;
export function finalizeSession(s: WorkoutSession, nowIso: string): WorkoutSession;
// drops sets with done=false; keeps entries even if empty; status 'completed'; finishedAt = nowIso (unless already set)
export function buildSessionFromDay(day: ProgramDay | null, date: LocalDate, nowIso: string): WorkoutSession;
```

`src/domain/programOps.ts`
```ts
export function addProgramItem(day: ProgramDay, exerciseId: string, t?: Partial<Omit<ProgramItem,'id'|'exerciseId'>>): ProgramDay; // defaults 2 × 8-10, '' , ''
export function updateProgramItem(day: ProgramDay, itemId: string, patch: Partial<Omit<ProgramItem,'id'>>): ProgramDay;
export function removeProgramItem(day: ProgramDay, itemId: string): ProgramDay;
export function moveProgramItem(day: ProgramDay, itemId: string, dir: -1 | 1): ProgramDay;
export function validateProgramItem(item: ProgramItem): string | null; // Turkish error message or null
// targetSets 1..10 int; repMin 1..50 int; repMax >= repMin, <= 50
```

`src/domain/dates.ts`
```ts
export function todayLocal(now?: Date): LocalDate;            // 'YYYY-MM-DD' local
export function dayKeyForDate(d: Date): DayKey;               // JS getDay 0=Sun → 'sun'
export function parseLocalDate(s: LocalDate): Date;           // local midnight
export const DAY_LABELS: Record<DayKey, { short: string; long: string }>;
// mon {Pzt, Pazartesi} tue {Sal, Salı} wed {Çar, Çarşamba} thu {Per, Perşembe} fri {Cum, Cuma} sat {Cmt, Cumartesi} sun {Paz, Pazar}
```

`src/domain/format.ts`
```ts
export function formatKg(n: number): string;          // tr-TR, max 2 fraction digits, no unit: 82.5 → '82,5'
export function formatNumber(n: number, maxFrac?: number): string; // tr-TR grouping: 12500 → '12.500'
export function formatDate(d: LocalDate): string;     // '12 Ara 2026'
export function formatDateShort(d: LocalDate): string;// '12 Ara'
export function formatDuration(min: number): string;  // '1 sa 5 dk' / '48 dk'
export function formatSets(sets: PerformedSet[]): string; // '80×6, 80×5' (kg omitted; uses formatKg)
export function parseDecimal(s: string): number | null;   // accepts ',' or '.', trims; '' → null; NaN → null
export function normalizeForSearch(s: string): string;    // toLocaleLowerCase('tr'), ı→i ş→s ğ→g ü→u ö→o ç→c, trim
export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string>;
// chest Göğüs, shoulders Omuz, back Sırt, biceps Biceps, triceps Triceps, legs Bacak, abs Karın, other Diğer
```

`src/domain/ids.ts`: `export function newId(): string;` (uses `crypto.randomUUID` when present, otherwise an RFC4122 v4 fallback built on `crypto.getRandomValues`).

### 3.4 Internal implementation notes for A (not consumed directly by others)
- `src/data/queries.ts` holds pure functions over arrays of sessions: `lastPerformanceFrom`, `historyFrom`, `summariesFrom`. **Both** `DexieRepository` and `MemoryRepository` use them, so the two behave the same.
  - If one exercise appears in several entries of one session, merge their sets into one history point and one LastPerformance.
  - "Last" means the newest completed session by (`date` desc, `startedAt` desc), skipping `excludeSessionId`, and only counting sessions with ≥1 done set for that exercise.
- Dexie queries: `db.sessions.where('exerciseIds').equals(id).toArray()`, then filter `status==='completed' && deletedAt===null`.
- `MemoryRepository` stores data in-memory with the same seed and the same `subscribe` semantics. It is used by `VITE_REPO=memory`, B/C development before Dexie lands, and tests.
- Every write emits a change event *after* commit. `importAll` and `wipeAll` emit `{table:'all'}`.
- Wrap Dexie errors as `RepoError('STORAGE', …)`. QuotaExceededError gets the message `'Depolama alanı dolu.'`.

### 3.5 Seed (`src/data/seed.ts`, package A)

`export const SEED_VERSION = 1; export function seedExercises(nowIso): Exercise[]; export function seedProgram(nowIso): ProgramDay[];`

Exercises. Names stay exactly as the user wrote them.

| id | name | muscleGroup |
|---|---|---|
| plate-loaded-chest-press | Plate Loaded Chest Press | chest |
| smith-low-incline-press | Smith Machine Low Incline Press | chest |
| chest-fly-machine | Chest Fly Machine | chest |
| shoulder-press-machine | Shoulder Press Machine | shoulders |
| lateral-raise | Lateral Raise | shoulders |
| cable-rear-delt-fly | Cable Rear Delt Fly | shoulders |
| triceps-pushdown | Triceps Pushdown | triceps |
| overhead-rope-extension | Overhead Rope Extension | triceps |
| lat-pulldown | Lat Pulldown | back |
| plate-loaded-wide-grip-row | Plate Loaded Wide Grip Row | back |
| cable-row | Cable Row | back |
| incline-dumbbell-curl | Incline Dumbbell Curl | biceps |
| dumbbell-curl | Dumbbell Curl | biceps |
| hammer-curl | Hammer Curl | biceps |
| leg-press | Leg Press | legs |
| leg-press-high-feet | Leg Press (üstten ayak yerleşimi) | legs |
| leg-extension | Leg Extension | legs |
| lying-leg-curl | Lying Leg Curl | legs |
| cable-crunch | Cable Crunch | abs |

Program. Format: item id → exerciseId, sets, repMin-repMax, intensity. `note` is always `''`.

- **mon**, weekday 1, "Göğüs / Omuz / Triceps":
  - mon-1 plate-loaded-chest-press 2, 5-6, "RIR 1"
  - mon-2 smith-low-incline-press 2, 5-6, "RIR 1"
  - mon-3 chest-fly-machine 1, 6-8, "Failure"
  - mon-4 shoulder-press-machine 2, 6-8, "RIR 1"
  - mon-5 lateral-raise 3, 8-10, "Failure"
  - mon-6 triceps-pushdown 2, 6-8, "Failure"
  - mon-7 overhead-rope-extension 2, 8-10, "Failure"
- **tue**, 2, "Sırt / Biceps":
  - tue-1 lat-pulldown 2, 6-8, "RIR 1-Failure"
  - tue-2 plate-loaded-wide-grip-row 3, 6-8, "RIR 1-Failure"
  - tue-3 cable-row 1, 8-10, "Failure"
  - tue-4 incline-dumbbell-curl 2, 6-8, "Failure"
  - tue-5 dumbbell-curl 2, 6-8, "Failure"
  - tue-6 hammer-curl 2, 8-10, "Failure"
- **wed**, 3, "Bacak / Karın":
  - wed-1 leg-press 2, 6-8, "RIR 1-2"
  - wed-2 leg-press-high-feet 2, 10-12, ""
  - wed-3 leg-extension 2, 8-10, "Failure"
  - wed-4 lying-leg-curl 3, 8-10, "RIR 1"
  - wed-5 cable-crunch 3, 10-10, ""
- **thu**, 4, "Dinlenme", isRest true, items []
- **fri**, 5, "Omuz / Göğüs / Triceps":
  - fri-1 shoulder-press-machine 2, 6-8, "RIR 1"
  - fri-2 lateral-raise 3, 8-10, "Failure"
  - fri-3 smith-low-incline-press 2, 5-6, "RIR 1"
  - fri-4 chest-fly-machine 2, 6-8, "Failure"
  - fri-5 cable-rear-delt-fly 2, 8-10, "Failure"
  - fri-6 triceps-pushdown 2, 6-8, "Failure"
  - fri-7 overhead-rope-extension 2, 8-10, "Failure"
- **sat**, 6, "Sırt / Biceps / Bacak / Karın":
  - sat-1 plate-loaded-wide-grip-row 3, 6-8, "RIR 1-Failure"
  - sat-2 lat-pulldown 3, 6-8, "RIR 1-Failure"
  - sat-3 dumbbell-curl 2, 6-8, "Failure"
  - sat-4 hammer-curl 2, 8-10, "Failure"
  - sat-5 leg-extension 2, 6-8, "Failure"
  - sat-6 lying-leg-curl 1, 8-10, "Failure"
  - sat-7 cable-crunch 3, 10-10, ""
- **sun**, 7, "Dinlenme", isRest true, items []

### 3.6 Backup (`src/data/backup.ts`, package A)
```ts
export function isBackupFile(x: unknown): x is BackupFile;           // structural guard
export function migrateBackup(raw: unknown): BackupFile;             // throws RepoError('INVALID_BACKUP', Turkish message)
export function backupFileName(now?: Date): string;                  // 'antrenman-yedek-2026-12-12.json'
```
Validation checks:
- `app === 'antrenman-defteri'`
- `formatVersion` is a known version
- arrays exist
- every exercise, programDay and session has a string `id`
- `programDays.length === 7`
- every session's `entries[].exerciseId` refers to an exercise present in the file
- numbers are finite

`exportAll()` includes soft-deleted rows. `importAll()` sets `exerciseIds` again on each session.

The file download/share UI lives in package C (§4.5).

---

## 4. Screens, routes and behavior

### 4.1 Routing (`src/app/routes.tsx`, package D). HashRouter.

| Route | Screen component (named export, file) | Package | Tab highlighted |
|---|---|---|---|
| `/` | redirect → `/today` | D | – |
| `/today` | `TodayScreen` — `src/features/workout/TodayScreen.tsx` | B | Bugün |
| `/workout/:sessionId` | `WorkoutScreen` — `src/features/workout/WorkoutScreen.tsx` | B | Bugün |
| `/program` | `ProgramScreen` — `src/features/program/ProgramScreen.tsx` | B | Program |
| `/program/:dayKey` | `ProgramDayScreen` — `src/features/program/ProgramDayScreen.tsx` | B | Program |
| `/progress` | `ProgressScreen` — `src/features/progress/ProgressScreen.tsx` | C | İlerleme |
| `/progress/:exerciseId` | `ExerciseProgressScreen` — `src/features/progress/ExerciseProgressScreen.tsx` | C | İlerleme |
| `/history` | `HistoryScreen` — `src/features/history/HistoryScreen.tsx` | C | Geçmiş |
| `/history/:sessionId` | `SessionDetailScreen` — `src/features/history/SessionDetailScreen.tsx` | C | Geçmiş |
| `/settings` | `SettingsScreen` — `src/features/settings/SettingsScreen.tsx` | C | Ayarlar |
| `*` | redirect → `/today` | D | – |

- Every screen is `export function XScreen(): JSX.Element` with no props. Screens read params with `useParams`.
- Unknown ids show `EmptyState` with the title "Bulunamadı" and a back link.
- **Bottom tab bar** (D) has 5 tabs, each with an icon and label: Bugün `/today`, Program `/program`, İlerleme `/progress`, Geçmiş `/history`, Ayarlar `/settings`.
  - Active state follows the first path segment (`/workout` belongs to Bugün).
  - Icons are inline SVG in `BottomNav.tsx`, with no icon library.
  - When an input or textarea is focused, the bar is hidden with `body:has(input:focus, textarea:focus) .bottom-nav { display:none }`, so the iOS keyboard never pushes it into the content.
  - If an in-progress session exists, the Bugün tab shows a small accent dot. D reads this with `useRepoQuery(r => r.getActiveSession(), [])`.

### 4.2 Shared UI primitives (package D, `src/components/ui/`, signatures FIXED)

```ts
// PageHeader.tsx — sticky, includes safe-area top padding
export function PageHeader(p: { title: string; subtitle?: string; backTo?: string; right?: React.ReactNode }): JSX.Element;
// backTo renders a '‹ Geri' button (aria-label 'Geri') that navigates to that route.

// BottomSheet.tsx — modal sheet from bottom, backdrop click / Escape closes, focus trapped, max-height 85dvh, scrollable, safe-area bottom padding. Rendered via portal into document.body.
export function BottomSheet(p: { open: boolean; title?: string; onClose: () => void; children: React.ReactNode }): JSX.Element | null;

// ConfirmSheet.tsx — built on BottomSheet
export function ConfirmSheet(p: { open: boolean; title: string; message?: string; confirmLabel: string;
  cancelLabel?: string /* default 'Vazgeç' */; destructive?: boolean; onConfirm: () => void; onCancel: () => void }): JSX.Element | null;

// EmptyState.tsx
export function EmptyState(p: { title: string; description?: string; action?: React.ReactNode }): JSX.Element;

// SegmentedControl.tsx — horizontally scrollable pill group, each option min 44px tall
export function SegmentedControl<T extends string>(p: { options: { value: T; label: string }[]; value: T;
  onChange: (v: T) => void; ariaLabel: string }): JSX.Element;

// toast.ts / ToastHost.tsx
export function toast(message: string, opts?: { kind?: 'info' | 'success' | 'error'; durationMs?: number /* 2500 */ }): void;
export function ToastHost(): JSX.Element; // mounted once by App, above bottom nav
```

**Global CSS class contract** (`src/styles/global.css`, D). B and C may use these classes and tokens. Everything else goes in their own `*.module.css`.
- Tokens on `:root`:
  - `--bg #0f1115`, `--surface #181b21`, `--surface-2 #22262e`, `--border #2e333d`
  - `--text #f2f4f7`, `--text-muted #9aa3b2`
  - `--accent #4f8cff`, `--accent-contrast #fff`
  - `--success #34c759`, `--warning #ffb020`, `--danger #ff5a5f`
  - `--radius 12px`, `--radius-sm 8px`
  - `--space-1..6` = 4/8/12/16/24/32px
  - `--tap 48px`, `--nav-height 64px`
  - `--safe-top env(safe-area-inset-top)`, `--safe-bottom env(safe-area-inset-bottom)`
  - `--font` = system-ui stack
- The app is dark only (`color-scheme: dark`).
- Classes:
  - Buttons: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger`, `.btn-block`, `.btn-lg` (min-height 56px), `.btn-icon` (48×48)
  - Surfaces and lists: `.card`, `.list`, `.list-item` (min-height 56px, tappable)
  - Chips and badges: `.chip`, `.chip-active`, `.badge`, `.badge-accent`, `.badge-success`, `.badge-warning`
  - Forms: `.input` (font-size 16px, so iOS does not zoom)
  - Text: `.muted`, `.small`
  - Layout: `.stack` (flex column, gap `--space-3`), `.row` (flex row, align center, gap `--space-2`), `.spacer` (flex 1), `.screen` (padding `--space-4`)
- Base rules:
  - `html, body { overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }`
  - `button, a, input { touch-action: manipulation; }`
  - Every input, select and textarea has a computed font-size ≥ 16px.

### 4.3 Package B screens (workout + program)

**TodayScreen `/today`**
1. If `getActiveSession()` returns a session, show a prominent card at the top: "Devam eden antrenman", the session title, a start time like "Başlangıç 18:42", a primary button "Devam Et" that goes to `/workout/:id`, and a ghost button "İptal et" that opens a ConfirmSheet ("Antrenman silinsin mi?", destructive) and calls `deleteSession`. Below this card, do not show the start UI.
2. Otherwise:
   - A day chip row with 7 chips (Pzt…Paz). The default selection is `dayKeyForDate(new Date())`.
   - The header shows the long day name plus the day title.
   - If the selected day is a rest day: show `EmptyState` "Bugün dinlenme günü" with the description "Başka bir gün seçerek yine de antrenman yapabilirsin."
   - Otherwise show a preview list of the items: exercise name, the target formatted `2 × 5–6 · RIR 1`, and on a second muted line "Son: 80×6, 80×5 · 3 Ara" from `getLastPerformances`. If a progression hint applies, add the badge `↑ 82,5 kg`.
   - Show a sticky bottom primary button `btn-lg btn-block` "Antrenmanı Başlat". It calls `startSession(dayKey)` and navigates to `/workout/:id`.
   - Show a secondary link button "Serbest antrenman" that calls `startSession(null)`.
   - Items with an empty program day are fine: the session starts empty and the user adds exercises.

**WorkoutScreen `/workout/:sessionId`**
- Loading: `getSession(id)` once into **local state** (`useState<WorkoutSession>`).
  - Do not re-render inputs from `useRepoQuery` while the user is typing.
  - Each edit runs: apply a `sessionOps` function → `setSession(next)` → `repo.saveSession(next)`. On failure, show `toast('Kaydedilemedi', {kind:'error'})`.
  - Note text saves are debounced by 500 ms. Set saves are immediate.
- `getLastPerformances(exerciseIds, { excludeSessionId })` and `getSettings()` are read with `useRepoQuery`.
- **Header:** title, `formatDate(date)`, a running timer "mm:ss" or "1 sa 5 dk" from `startedAt` that updates every 30 s, and a right-side button "Bitir".
- **Entry card** (`ExerciseEntryCard`), one per entry, all expanded and stacked:
  - Line 1: exercise name (bold), plus a `⋯` menu button (`.btn-icon`, aria-label "Seçenekler").
  - Line 2 (muted): `Hedef: 2 × 5–6 · RIR 1`. If `source==='swap'`, append "(yerine: <original name>)".
  - Line 3 (muted, only if a LastPerformance exists): `Geçen sefer (3 Ara): 80×6, 80×5`.
  - Progression badge: if `progressionHint(last.sets, entry.targetSets, entry.repMax, settings.weightIncrementKg)` returns a hint, show `.badge-accent` with "↑ Ağırlığı artır: 82,5 kg dene".
  - **Set rows** (`SetRow`). Grid: `[#] [kg stepper] [tekrar stepper] [✓]`, fitting 343 px of content width at 375 px.
    - `NumberStepper` is `[−] [input] [+]`. Buttons are 40×48 and the input is ≥56 px wide.
    - The weight input uses `inputMode="decimal"` and steps by `settings.weightIncrementKg`.
    - The reps input uses `inputMode="numeric"` and steps by 1.
    - The stepper never goes below 0, and below 1 for reps.
    - Inputs keep a draft *string*. Commit with `parseDecimal` on blur, on Enter, or on any ± tap. **Turkish iOS keyboards type ',' as the decimal separator, so parseDecimal must accept it.**
    - **Placeholders** come from last time: set i uses `last.sets[i]`, falling back to the last element. Show them as the input placeholder in muted color.
    - **✓ button** (48×48):
      - If weight is empty, it takes the placeholder weight. If reps is empty, it takes the placeholder reps.
      - If there is still no value, focus the empty field and do not mark the set.
      - Otherwise call `updateSet(..., { weightKg, reps, done: true })`. A done row shows a green check and a tinted row background.
      - Tapping ✓ again un-marks the set (`done:false`).
      - When a set is marked done, **prefill the next empty set** of that entry with the same weight (as a value, not a placeholder) if it has no weight.
    - Row number tap → "Seti sil" sheet, which removes the set.
  - Card footer: "+ Set ekle". The new set copies the weight of the last set that has a weight.
  - `⋯` menu (BottomSheet) options:
    - "Egzersizi değiştir" → ExercisePicker → `swapEntryExercise`. If the entry has done sets, first confirm "Girilen setler silinecek."
    - "Not ekle/düzenle" → textarea sheet → `setEntryNote`
    - "Yukarı taşı" / "Aşağı taşı" → `moveEntry`
    - "Bu antrenmandan kaldır" → confirm → `removeEntry`
  - Swaps and adds **never** change the program.
- Bottom of the list: "+ Egzersiz ekle" → ExercisePicker → `addEntry`, using program targets defaults.
- **Finish flow:** "Bitir" → `FinishSheet`.
  - It shows `sessionStats`: "5 egzersiz · 14 set · 8.420 kg hacim · 52 dk".
  - If any entry still has undone sets that contain values, warn: "Tamamlanmamış setler kaydedilmeyecek."
  - A session-level note textarea "Antrenman notu".
  - "Kaydet ve bitir" (primary) runs `finishSession(id)`.
  - Then for each exercise, compute new PRs: get `getExerciseHistory`, take the point for this session, compare with `computeRecords` of the earlier points, and pass both to `findNewRecords`.
  - If there are new PRs, show `toast('Yeni rekor! 🏆 …', {kind:'success'})`. Exactly one emoji is allowed here.
  - Navigate to `/history/:id`.
- **Editing a completed session** (reached from C's "Düzenle"): same screen. The header button reads "Kaydet" instead of "Bitir" and navigates back to `/history/:id`. Status stays completed.
- **Wake lock** (nice-to-have): while the screen is mounted and the session is in progress, request `navigator.wakeLock?.request('screen')` and re-acquire it on `visibilitychange`. Fail silently.

**ExercisePicker** (`src/features/exercises/ExercisePicker.tsx`, B; used only by B)
```ts
export function ExercisePicker(p: { open: boolean; title: string; excludeIds?: string[];
  onPick: (exercise: Exercise) => void; onClose: () => void }): JSX.Element | null;
```
- A BottomSheet containing a search input (autofocus) and a list of exercises grouped by `MUSCLE_GROUP_LABELS`, filtered with `normalizeForSearch`.
- If the query has no exact match, show a final row "+ Yeni egzersiz: "<query>"". It opens an inline muscle-group chip selector, then calls `createExercise` and passes the result to `onPick`.

**ProgramScreen `/program`**
- A list of 7 days: long day name, title, and either "N egzersiz" or "Dinlenme". Tap → `/program/:dayKey`.

**ProgramDayScreen `/program/:dayKey`**
- Loads the day into local state. Each change saves immediately with `saveProgramDay`.
- Editable title input. A rest-day toggle "Dinlenme günü".
  - Turning rest ON when the day has items asks for confirmation. The items are kept but hidden. `isRest` only affects the Today default.
- Item list. Each row shows the name and `2 × 5–6 · RIR 1`, plus ↑ and ↓ `.btn-icon`s for reordering. Drag-and-drop is deliberately not used because it is unreliable on touch.
  - Tapping a row opens `ProgramItemEditor`, a BottomSheet with:
    - "Set sayısı" stepper
    - "Tekrar aralığı" with min and max steppers
    - "Yoğunluk" text input plus quick chips: "RIR 1", "RIR 1-2", "RIR 1-Failure", "Failure", "—" (clear)
    - "Not"
    - "Kaydet", and "Programdan kaldır" (danger, with confirm)
  - Validation messages come from `validateProgramItem`.
- "+ Egzersiz ekle" → ExercisePicker → `addProgramItem`.
- Footer link "Bu değişiklikler geçmiş antrenmanları etkilemez." (muted info text)

### 4.4 Package C screens (progress, history, settings)

**ProgressScreen `/progress`**
- A search input and a list from `getExerciseSummaries()`.
- Each row shows the name, `MUSCLE_GROUP_LABELS`, and a muted line "Son: 3 Ara · En ağır: 85 kg × 6".
- Exercises never performed appear at the bottom with the muted text "Henüz kayıt yok".
- Tap → `/progress/:exerciseId`.

**ExerciseProgressScreen `/progress/:exerciseId`**
- PageHeader shows the exercise name with `backTo="/progress"`. The right-side button "Düzenle" opens a sheet to rename the exercise and change its muscle group (`updateExercise`).
- `SegmentedControl` for the metric: "En ağır set" (topWeightKg), "Tahmini 1TM" (bestE1RM), "Hacim" (volumeKg).
- `SegmentedControl` for the range: "3 Ay", "6 Ay", "1 Yıl", "Tümü". Default is "Tümü" if there are ≤ 30 points, otherwise "6 Ay".
- **LineChart** (`src/features/progress/LineChart.tsx`, C):
  ```ts
  export interface ChartPoint { x: number /* epoch ms */; y: number; label: string /* tooltip text */ }
  export function LineChart(p: { points: ChartPoint[]; height?: number /* 220 */; formatY: (n: number) => string;
    formatX: (ms: number) => string; ariaLabel: string }): JSX.Element;
  ```
  - Responsive width: measure the container with ResizeObserver.
  - The x scale is a time scale. The y scale is nice-rounded with 4 gridlines and a 10% pad, and never goes below 0 unless the data does.
  - Draw a polyline plus point dots (r=4). The last point is highlighted with `--accent`.
  - Tap or pointer near a point (nearest by x) selects it. Show a vertical guide and a tooltip card with the label, for example "3 Ara · 85 kg × 6 · 1TM 102".
  - Show at most 4 x-axis labels.
  - 0 points → EmptyState "Henüz veri yok". 1 point → a single dot plus the value text.
  - A visually hidden `<table>` lists the values for accessibility.
- **Kişisel rekorlar** card (`PRList`), from `computeRecords(history)`. Three rows:
  - "En ağır set: 85 kg × 6 — 3 Ara"
  - "Tahmini 1TM: 102 kg (85×6) — 3 Ara"
  - "En yüksek hacim: 1.530 kg — 28 Kas"
- **Geçmiş** list for this exercise, newest first: date, `formatSets(sets)`, and the note in muted text. Tap → `/history/:sessionId`.

**HistoryScreen `/history`**
- Paginated with `listSessions({limit:30, offset})` and a "Daha fazla" button.
- Rows are grouped by month header ("Aralık 2026").
- Each row shows the date, the title, and a muted line from `sessionStats`: "6 egzersiz · 14 set · 8.420 kg".
- Empty: EmptyState "Henüz antrenman yok" with an action button "Antrenmana başla" that goes to `/today`.

**SessionDetailScreen `/history/:sessionId`**
- Header shows the title and date, with `backTo="/history"`.
- A stats row (duration, sets, volume) and the session note.
- For each entry: the name (plus "(yerine: X)" if swapped), the sets listed "1. 80 kg × 6", the e1RM of the best set (muted), and the entry note. Entries with no sets show "Atlandı".
- Buttons:
  - "Düzenle" → `/workout/:sessionId`
  - "Sil" → ConfirmSheet ("Bu antrenman silinsin mi? Bu işlem geri alınamaz.", destructive) → `deleteSession` → navigate to `/history`

**SettingsScreen `/settings`**
1. **Yedekleme** section
   - "Son yedek: 3 Ara 2026", or "Hiç yedek alınmadı" shown with `.badge-warning`.
   - **"Dışa aktar (JSON)"**:
     - Run `exportAll()`, then `JSON.stringify(file, null, 2)`, then build a Blob of type `application/json`.
     - If `navigator.canShare?.({ files: [file] })`, call `navigator.share({ files:[new File([blob], backupFileName(), {type:'application/json'})], title:'Antrenman yedeği' })`. This is the iOS standalone path, where the user picks "Dosyalara Kaydet". An AbortError from share means the user cancelled, so stay silent.
     - Otherwise use an `<a download>` object-URL fallback.
     - On success, run `updateSettings({ lastExportAt: now })` and `toast('Yedek oluşturuldu', {kind:'success'})`.
   - **"İçe aktar"**:
     - Use a hidden `<input type="file" accept="application/json,.json">`, then `file.text()`, then `JSON.parse`.
     - Show a ConfirmSheet: "Mevcut tüm veriler bu yedekle değiştirilecek." with a summary of the counts from the parsed file. Use `destructive` and the label "Değiştir".
     - Then call `importAll`. On success, toast "Yedek geri yüklendi". On `INVALID_BACKUP` or a parse error, toast "Geçersiz yedek dosyası" with `kind:'error'`.
2. **Depolama** section, from `getStorageStatus()`:
   - "Kalıcı depolama: Açık ✓ / Kapalı" (use a text checkmark, not an emoji) and "Kullanım: 1,2 MB".
   - If not persisted and supported, show the button "Kalıcı depolama iste", which calls `requestPersistentStorage()` and then re-reads the status.
   - If not supported, show the text "Bu tarayıcı kalıcı depolamayı desteklemiyor. Düzenli yedek almayı unutma."
   - Always show this muted note: "iPhone'da Safari, uzun süre kullanılmayan sitelerin verilerini silebilir. Ana ekrana eklenmiş uygulamayı kullan ve düzenli yedek al."
3. **Antrenman** section: "Ağırlık artışı" `SegmentedControl` with options 1 / 1,25 / 2,5 / 5 kg, saved with `updateSettings({weightIncrementKg})`.
4. **Program** section: "Programı varsayılana sıfırla" → ConfirmSheet → `resetProgramToSeed()`.
5. **Tehlikeli bölge** section: "Tüm verileri sil". It needs two confirmations; the second asks the user to type "SİL". Then call `wipeAll()`.
6. Footer: "Sürüm {__APP_VERSION__}". `__APP_VERSION__` is a global string `define`d by D in `vite.config.ts` and declared in `src/vite-env.d.ts`.

Export reminder: package D's `AppLayout` shows a dismissible top banner "Son yedeğin üzerinden 7 günden fazla geçti. Ayarlar > Dışa aktar" when **all** of the following hold:
- ≥ 1 completed session exists
- `lastExportAt` is null or older than 7 days
- the route is not `/workout/*`

Dismissal lasts for the in-memory session only.

### 4.5 Package D: app shell and PWA behavior
- **`main.tsx` startup:**
  1. Render a splash containing only "Yükleniyor…".
  2. `const repo = await createRepository()`.
  3. Render `<RepositoryProvider repo={repo}><App/></RepositoryProvider>`.
  4. Fire-and-forget `requestPersistentStorage()`, only if `getStorageStatus()` says it is not yet persisted.
  - If `createRepository` throws, render the error screen "Veriler açılamadı" with the error message and a "Yeniden dene" button that reloads. This can happen, for example, in private mode.
- **`App.tsx`:** HashRouter, routes, `AppLayout` (Outlet, `BottomNav`, `ToastHost`, `InstallHint`, `UpdatePrompt`, export banner), and an `ErrorBoundary` with the fallback "Bir şeyler ters gitti" plus a "Yenile" button.
- **`InstallHint`:**
  - iOS Safari and not standalone. Detect iOS with `/iPhone|iPad|iPod/` or (`navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1`). Detect standalone with `navigator.standalone === true || matchMedia('(display-mode: standalone)').matches`.
    - Show a bottom card above the nav: "Uygulamayı yükle: Safari'de **Paylaş** simgesine dokun, ardından **Ana Ekrana Ekle**'yi seç." Include an inline share-icon SVG.
    - Add the second line "Not: Safari'de girdiğin veriler ana ekran uygulamasına taşınmaz; yüklemeden önce antrenman girme." This is because iOS keeps separate storage for the Safari tab and the home-screen app.
    - "Tamam" sets `installHintDismissedAt`.
  - Android/Chromium: capture `beforeinstallprompt`, call `preventDefault`, and show the same card with the button "Yükle" that calls `prompt()`.
  - Hidden when standalone or already dismissed.
- **`UpdatePrompt`:** uses `useRegisterSW` from `virtual:pwa-register/react`. When `needRefresh` is set, show a toast-like bar "Yeni sürüm hazır" with the button "Güncelle" (`updateServiceWorker(true)`). The app never auto-reloads, so a workout is never interrupted. Data is persisted anyway.
- **Layout:**
  - `#root` min-height `100dvh`.
  - `main` has `padding-bottom: calc(var(--nav-height) + var(--safe-bottom))`.
  - BottomNav is fixed at the bottom with `padding-bottom: var(--safe-bottom)` and `padding-left/right: env(safe-area-inset-left/right)`.
  - PageHeader top padding is `var(--safe-top)`.
- **`index.html` head:**
  - `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`
  - `<meta name="theme-color" content="#0f1115">`
  - `<meta name="apple-mobile-web-app-capable" content="yes">`
  - `<meta name="mobile-web-app-capable" content="yes">`
  - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`
  - `<meta name="apple-mobile-web-app-title" content="Antrenman">`
  - `<link rel="apple-touch-icon" href="apple-touch-icon-180x180.png">`
  - `<link rel="icon" href="favicon.ico" sizes="48x48">`
  - `<link rel="icon" href="icon.svg" type="image/svg+xml">`
  - `<html lang="tr">`
  - `<title>Antrenman Defteri</title>`
- **Manifest** (via vite-plugin-pwa):
  - `name: 'Antrenman Defteri'`, `short_name: 'Antrenman'`, `lang: 'tr'`
  - `display: 'standalone'`, `orientation: 'portrait'`
  - `background_color` and `theme_color` both `'#0f1115'`
  - `start_url`, `scope` and `id` all equal to `base`
  - Icons: `pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png` (purpose any), `maskable-icon-512x512.png` (purpose maskable)
- **Workbox:**
  - `globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']`
  - `navigateFallback: 'index.html'`
  - `cleanupOutdatedCaches: true`
  - No runtime caching, since there are no network APIs.
- **Icons:** `public/icon.svg` is a simple white dumbbell on an `#4f8cff` rounded square, with safe padding for the maskable variant. `pwa-assets.config.ts` uses `preset: 'minimal-2023'`. Run `npx pwa-assets-generator` once and **commit** the generated PNGs and ICO.
- **`vite.config.ts`:**
  - `base` from `BASE_PATH`
  - plugins `react()` and `VitePWA({...})`
  - `define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version + '+' + (process.env.GITHUB_SHA?.slice(0,7) ?? 'dev')) }`
- **`.github/workflows/deploy.yml`:**
  - Triggers on push to `main` and on `workflow_dispatch`.
  - Permissions `pages: write` and `id-token: write`.
  - Steps: checkout, setup-node 22 with npm cache, `npm ci`, `npm test -- --run`, `BASE_PATH=/antrenman-defteri/ npm run build`, `actions/upload-pages-artifact` (path `dist`), `actions/deploy-pages`.
  - The README section, written by D, tells the user to set Settings → Pages → Source to "GitHub Actions".
  - If the repo is named differently, change `BASE_PATH` here. That is the only place.
- `public/.nojekyll` is not needed with the Actions deploy, but it is harmless; include it.

### 4.6 Turkish UI glossary (use these exact terms)
- Tabs: Bugün, Program, İlerleme, Geçmiş, Ayarlar
- Actions: Antrenmanı Başlat, Devam Et, Bitir, Kaydet ve bitir, Kaydet, Vazgeç, Sil, Düzenle, Geri, Set ekle, Egzersiz ekle, Egzersizi değiştir, Bu antrenmandan kaldır, Programdan kaldır, Yukarı taşı, Aşağı taşı, Not ekle, Dışa aktar, İçe aktar, Güncelle, Yükle, Tamam
- Labels: Set, Tekrar, kg, Hedef, Geçen sefer, Son, Yoğunluk, Not, Antrenman notu, Dinlenme günü, Serbest antrenman, Hacim, En ağır set, Tahmini 1TM, Kişisel rekorlar, En yüksek hacim, Yeni rekor!, Ağırlığı artır, Atlandı, Henüz kayıt yok, Kalıcı depolama, Son yedek
- Units and format: `80 kg × 6`, compact `80×6`, decimal comma `82,5`, thousands dot `8.420`, dates `3 Ara 2026`

---

## 5. File and folder structure (exact)

```
/
├─ index.html                         D
├─ package.json                       Phase 0 (frozen afterwards; lead only)
├─ package-lock.json                  Phase 0
├─ tsconfig.json                      Phase 0 (strict, noUnusedLocals, noUnusedParameters, jsx react-jsx, types: ["vite/client","vite-plugin-pwa/react"])
├─ tsconfig.node.json                 Phase 0
├─ vite.config.ts                     D
├─ vitest.config.ts                   A   (environment 'node', setupFiles ['src/test/setup.ts'], include src/**/*.test.ts)
├─ pwa-assets.config.ts               D
├─ README.md                          D   (dev, build, deploy, backup advice)
├─ .gitignore                         Phase 0
├─ .github/workflows/deploy.yml       D
├─ public/
│  ├─ icon.svg                        D
│  ├─ favicon.ico, apple-touch-icon-180x180.png, pwa-64x64.png, pwa-192x192.png,
│  │  pwa-512x512.png, maskable-icon-512x512.png   D (generated, committed)
│  └─ .nojekyll                       D
└─ src/
   ├─ main.tsx                        D
   ├─ vite-env.d.ts                   D   (vite/client refs, declare const __APP_VERSION__: string)
   ├─ app/
   │  ├─ App.tsx                      D
   │  ├─ routes.tsx                   D
   │  ├─ AppLayout.tsx                D
   │  ├─ AppLayout.module.css         D
   │  ├─ BottomNav.tsx                D
   │  ├─ BottomNav.module.css         D
   │  ├─ InstallHint.tsx              D
   │  ├─ UpdatePrompt.tsx             D
   │  ├─ BackupReminder.tsx           D
   │  └─ ErrorBoundary.tsx            D
   ├─ components/ui/
   │  ├─ PageHeader.tsx               D
   │  ├─ BottomSheet.tsx              D
   │  ├─ ConfirmSheet.tsx             D
   │  ├─ EmptyState.tsx               D
   │  ├─ SegmentedControl.tsx         D
   │  ├─ toast.ts                     D
   │  ├─ ToastHost.tsx                D
   │  └─ ui.module.css                D
   ├─ styles/
   │  └─ global.css                   D   (imported once in main.tsx)
   ├─ data/
   │  ├─ types.ts                     A (contract, Phase 0 verbatim)
   │  ├─ repository.ts                A (contract, Phase 0 verbatim)
   │  ├─ index.ts                     A
   │  ├─ createRepository.ts          A
   │  ├─ db.ts                        A
   │  ├─ dexieRepository.ts           A
   │  ├─ memoryRepository.ts          A
   │  ├─ queries.ts                   A
   │  ├─ seed.ts                      A
   │  ├─ backup.ts                    A
   │  ├─ storagePersistence.ts        A
   │  ├─ RepositoryContext.tsx        A
   │  ├─ hooks.ts                     A
   │  ├─ dexieRepository.test.ts      A
   │  ├─ memoryRepository.test.ts     A
   │  ├─ queries.test.ts              A
   │  ├─ backup.test.ts               A
   │  └─ seed.test.ts                 A
   ├─ domain/
   │  ├─ calc.ts                      A
   │  ├─ sessionOps.ts                A
   │  ├─ programOps.ts                A
   │  ├─ dates.ts                     A
   │  ├─ format.ts                    A
   │  ├─ ids.ts                       A
   │  ├─ calc.test.ts                 A
   │  ├─ sessionOps.test.ts           A
   │  ├─ programOps.test.ts           A
   │  ├─ dates.test.ts                A
   │  └─ format.test.ts               A
   ├─ test/
   │  └─ setup.ts                     A   (import 'fake-indexeddb/auto')
   └─ features/
      ├─ workout/
      │  ├─ TodayScreen.tsx           B
      │  ├─ WorkoutScreen.tsx         B
      │  ├─ ExerciseEntryCard.tsx     B
      │  ├─ SetRow.tsx                B
      │  ├─ NumberStepper.tsx         B
      │  ├─ FinishSheet.tsx           B
      │  ├─ useWakeLock.ts            B
      │  ├─ workoutHelpers.ts         B   (pure: placeholderFor(last, index), formatTarget(entry|item))
      │  ├─ workoutHelpers.test.ts    B
      │  └─ workout.module.css        B
      ├─ program/
      │  ├─ ProgramScreen.tsx         B
      │  ├─ ProgramDayScreen.tsx      B
      │  ├─ ProgramItemEditor.tsx     B
      │  └─ program.module.css        B
      ├─ exercises/
      │  ├─ ExercisePicker.tsx        B
      │  └─ exercises.module.css      B
      ├─ progress/
      │  ├─ ProgressScreen.tsx        C
      │  ├─ ExerciseProgressScreen.tsx C
      │  ├─ LineChart.tsx             C
      │  ├─ chartScale.ts             C   (pure: niceTicks, linear scale, nearestIndex)
      │  ├─ chartScale.test.ts        C
      │  ├─ PRList.tsx                C
      │  └─ progress.module.css       C
      ├─ history/
      │  ├─ HistoryScreen.tsx         C
      │  ├─ SessionDetailScreen.tsx   C
      │  └─ history.module.css        C
      └─ settings/
         ├─ SettingsScreen.tsx        C
         ├─ backupFile.ts             C   (download/share + read file helpers)
         └─ settings.module.css       C
```

`package.json` scripts, written in Phase 0:
- `"dev": "vite"`
- `"build": "tsc -b && vite build"`
- `"preview": "vite preview"`
- `"test": "vitest"`
- `"typecheck": "tsc -b --noEmit"`
- `"icons": "pwa-assets-generator"`

---

## 6. Work split

### Phase 0: Bootstrap (lead or orchestrator, sequential, about 15 minutes, BEFORE spawning A–D)
1. Scaffold Vite react-ts in the project root and install the exact dependency set in §1.1. Write `package.json` scripts, `tsconfig*.json` and `.gitignore`.
2. Write `src/data/types.ts` and `src/data/repository.ts` **verbatim from §2.1 and §3.1**.
3. Create **stub files with the exact exported signatures** for every cross-package import, so every package compiles from the first minute:
   - **A stubs:** `src/data/index.ts` (the real re-export list from §3.2), `createRepository.ts`, `RepositoryContext.tsx`, `hooks.ts`, `storagePersistence.ts`, and `src/domain/{calc,sessionOps,programOps,dates,format,ids}.ts`. Function bodies `throw new Error('TODO')`, except that the constants `DAY_LABELS` and `MUSCLE_GROUP_LABELS` are filled in.
   - **D stubs:** each `src/components/ui/*` file with a minimal working render (for example, `BottomSheet` renders children when open), `toast.ts` (console.log), and `src/styles/global.css` (empty).
   - **B/C stubs:** each screen file in §4.1 exporting `XScreen` that renders `<h1>XScreen</h1>`.
   - **D:** a minimal `main.tsx`, `App.tsx` and `routes.tsx` wiring the routes.
4. `npm run typecheck` must pass. Commit "Phase 0 bootstrap".
5. From here on, **file ownership is as listed in §5**. Owners overwrite their stubs.

### Package A: Data layer, domain logic, seed, tests
- **Owns:** `src/data/**`, `src/domain/**`, `src/test/**`, `vitest.config.ts`.
- **Provides:** everything in §2–§3.
- **Consumes:** nothing.
- **Delivery order (do this order, so B and C unblock early):**
  - **A1:** `ids`, `dates`, `format`, `calc`, `sessionOps`, `programOps`, `seed`, `queries`, `MemoryRepository`, `hooks`, `RepositoryContext`, and `createRepository`. `createRepository` initially returns memory **regardless** of kind.
  - **A2:** `db.ts` and `DexieRepository`. Switch the default to dexie.
  - **A3:** `backup.ts`, `importAll`/`exportAll`, `storagePersistence`.
  - **A4:** the full test suite.
- **Acceptance:**
  - All functions match the §3 signatures exactly. `npm run typecheck` is clean for A's files.
  - `npm test -- --run` passes, with ≥ 90% line coverage on `src/domain/calc.ts`, `sessionOps.ts` and `queries.ts`.
  - The DexieRepository test suite (fake-indexeddb) and the MemoryRepository suite run the **same shared contract tests**. Put them in a helper `runRepositoryContract(makeRepo)` inside `memoryRepository.test.ts`, exported for the dexie test.
  - First `init()` seeds 19 exercises and 7 days with exactly the §3.5 data. A second `init()` does not duplicate anything.
  - `startSession('mon')` creates 7 entries with targets snapshotted and `targetSets` empty sets each. A second `startSession` throws `ACTIVE_SESSION_EXISTS`.
  - `saveSession` maintains `exerciseIds` and `updatedAt`. `subscribe` fires after each write.
  - Lateral Raise logged on mon and fri appears in one `getExerciseHistory('lateral-raise')`.
  - `exportAll → wipeAll → importAll` round-trips deep-equal data, ignoring `updatedAt` on settings.
  - A malformed import throws `INVALID_BACKUP` and leaves the data untouched.

### Package B: Workout logging and program editing
- **Owns:** `src/features/workout/**`, `src/features/program/**`, `src/features/exercises/**`.
- **Consumes:** `src/data` (`useRepository`, `useRepoQuery`, types), `src/domain/*` functions, `src/components/ui/*`, and the global CSS classes.
- **Provides:** `TodayScreen`, `WorkoutScreen`, `ProgramScreen` and `ProgramDayScreen` (named exports at the §4.1 paths), and `ExercisePicker`.
- **Acceptance** (at 375×812, with `VITE_REPO=memory` or dexie):
  - Today defaults to the current weekday. Rest days show the rest message, and another day can still be started.
  - Starting Monday shows 7 cards with the correct targets. Logging a set takes **≤ 2 taps** when last-time placeholders exist (tap ✓).
  - Decimal comma input "82,5" stores 82.5.
  - Progression badge: if last time every Lateral Raise set was ≥ 10 reps across 3 sets at 10 kg, the badge reads "↑ Ağırlığı artır: 12,5 kg dene".
  - Swap, add and remove exercise in a session do not change `getProgramDay`.
  - A reload mid-workout restores every typed and done set. Today then shows "Devam eden antrenman".
  - Finish removes undone sets, navigates to `/history/:id`, and toasts new PRs.
  - Program editor: add, remove, reorder (↑/↓), and edit sets, reps and intensity all persist across reload. Invalid ranges show the Turkish validation message and are not saved.
  - Every tappable element is ≥ 44×44 px, and there is no horizontal scroll at 375 px.
  - Unit tests for `workoutHelpers.ts` pass.

### Package C: Progress, history, settings
- **Owns:** `src/features/progress/**`, `src/features/history/**`, `src/features/settings/**`.
- **Consumes:** `src/data`, `src/domain/*`, `src/components/ui/*`, global CSS.
- **Provides:** `ProgressScreen`, `ExerciseProgressScreen`, `HistoryScreen`, `SessionDetailScreen`, `SettingsScreen`.
- **Acceptance:**
  - The chart renders correctly for 0, 1, 2 and 100+ points, and switches between the 3 metrics and 4 ranges.
  - Tapping near a point shows its tooltip.
  - PR card values match `computeRecords`.
  - History is grouped by month and paginates. Session detail shows "Atlandı" for empty entries. Delete removes the session from history and from the progress charts.
  - Export produces a valid `BackupFile` named `antrenman-yedek-YYYY-MM-DD.json`. It uses the share sheet on iOS and a download on desktop.
  - Import shows the counts confirmation, and an invalid file gives an error toast with no data change.
  - The storage status section shows persisted/usage, and the request button re-reads status.
  - `chartScale.test.ts` passes.

### Package D: PWA shell, layout, theme, deploy
- **Owns:** `index.html`, `vite.config.ts`, `pwa-assets.config.ts`, `README.md`, `.github/**`, `public/**`, `src/main.tsx`, `src/vite-env.d.ts`, `src/app/**`, `src/components/ui/**`, `src/styles/**`.
- **Consumes:** `createRepository`, `RepositoryProvider`, `useRepoQuery`, `requestPersistentStorage`, `getStorageStatus`, and the screen components (by the fixed paths and names).
- **Provides:** the §4.2 UI primitives, the CSS contract, routing, the layout, and PWA/deploy.
- **Acceptance:**
  - `npm run build` produces `dist/` with `manifest.webmanifest`, `sw.js` and all icons.
  - Lighthouse PWA "installable" checks pass when served via `npm run preview`.
  - With `BASE_PATH=/antrenman-defteri/`, all assets, the manifest scope/start_url and the SW scope use that prefix. Verify with `vite preview --base`.
  - Offline: after the first load, DevTools offline plus a reload still boots the app and data loads.
  - Safe areas are honored on an iPhone with a notch, and content is never under the status bar or home indicator.
  - The bottom nav hides while an input is focused.
  - The iOS install hint appears only in iOS Safari, not in standalone. It can be dismissed persistently.
  - The update prompt appears after deploying a new build and never auto-reloads.
  - The ErrorBoundary catches screen errors.
  - The GitHub Actions workflow is valid. Optionally lint it with `actionlint`.

### Integration order
1. Phase 0 (stubs + contracts) → spawn A, B, C and D in parallel.
2. **A1** lands first. B and C switch from "stub throws" to the real memory repo, and the app runs end-to-end in memory.
3. **D** core (UI primitives, CSS, layout, routing) lands in parallel. B and C styling becomes final.
4. **A2/A3** land: the Dexie default, plus backup and persistence. Nothing changes for B, C or D.
5. B and C finish. D finishes PWA and deploy.
6. Lead integration pass: `npm run typecheck && npm test -- --run && npm run build`, then the E2E scenario in §7.2. Fix-ups go to the owning package's agent.

---

## 7. Test plan

### 7.1 Unit tests (Vitest)
`calc.test.ts`:
- epley: (100,1)=100; (100,10)≈133.33; (0,5)=0; (80,0)=0.
- metrics: empty is all zeros. Mixed sets give the right top weight, with ties broken by reps. Volume sum is correct.
- progressionHint:
  - all sets ≥ repMax with count ≥ targetSets → increase by the increment
  - one set below repMax → null
  - fewer sets than target → null
  - repMin = repMax = 10 (Cable Crunch) works
  - the hint uses the max weight when weights differ
- computeRecords: tie rules give the earliest; empty gives `{}`.
- findNewRecords: strict greater-than; no previous record gives an empty result.

`sessionOps.test.ts`:
- Operations are immutable: the input is deep-frozen and the tests pass.
- `doneAt` is set and cleared correctly.
- Swap keeps the original id across a double swap.
- finalize drops undone sets and keeps empty entries.
- `buildSessionFromDay` snapshots targets, and a null day gives an empty free session.

`programOps.test.ts`: move at edges is a no-op; the validation messages are correct.

`format.test.ts`:
- parseDecimal handles '82,5', '82.5', ' 80 ', '' and 'abc'.
- formatKg(82.5) = '82,5'.
- formatNumber(8420) = '8.420'.
- normalizeForSearch('İncline ŞIK') = 'incline sik'.

`dates.test.ts`: dayKeyForDate for all 7 days; todayLocal near midnight uses local time, not UTC.

`queries.test.ts`:
- Last performance excludes in-progress sessions, deleted sessions and `excludeSessionId`.
- An exercise appearing twice in one session merges.
- Sessions with only undone sets are skipped.
- History is sorted ascending.

Repository contract tests run against both memory and Dexie (§6 A). `backup.test.ts` covers the roundtrip and rejection cases: wrong app id, unknown version, dangling exerciseId, 6 program days.

B: `workoutHelpers.test.ts`. C: `chartScale.test.ts`.

### 7.2 End-to-end manual/browser scenario (Chrome DevTools device mode 375×812 or the in-app browser; then a real iPhone)
Run against `npm run build && npm run preview`, with `BASE_PATH=/antrenman-defteri/` to also test the base path.
1. Fresh profile. The app opens at `#/today` with today's weekday chip selected. Select **Pzt** and verify the 7 Monday exercises and their targets.
2. "Antrenmanı Başlat". On Plate Loaded Chest Press, type `80` (or `80` with a decimal comma like `82,5`) and `6`, tap ✓. Verify the next set is prefilled with 80. Log 2 sets. On Lateral Raise, log 3 sets of 10 kg × 10.
3. Swap Chest Fly Machine for another exercise via ⋯. Add "Cable Crunch" via "+ Egzersiz ekle". Add a note.
4. **Reload the page.** Today shows "Devam eden antrenman", and Devam Et restores every value.
5. Bitir, then "Kaydet ve bitir". Verify you land on the session detail page with correct sets and stats. Program → Pzt is unchanged (no swap leaked).
6. Select Cuma and start. Verify Lateral Raise shows "Geçen sefer: 10×10, 10×10, 10×10" and the badge "↑ Ağırlığı artır: 12,5 kg dene", because history is shared across days. Cancel this session ("İptal et").
7. İlerleme → Lateral Raise. The chart shows 1 point. Using a second dated session (log one more via the free workout), verify the metric toggles and the tooltip. The PR card is correct.
8. Program → Çar: add an exercise, move it up, change its reps to 8-12, remove another item. Reload and verify everything persisted.
9. Ayarlar → Dışa aktar. A JSON file is produced. Then "Tüm verileri sil" (with the double confirmation), and history is empty. Then İçe aktar the file. History, PRs and the program edits from step 8 are all restored.
10. Import a corrupted JSON. You get the error toast and the data is unchanged.
11. DevTools → Application: the manifest has no errors, the SW is activated, and the storage "persisted" state matches the Settings screen.
12. Go offline and reload: the app boots and data is visible. Logging a set while offline works.
13. Deploy a trivial change. On reopen, "Yeni sürüm hazır → Güncelle" appears.
14. **Real iPhone (Safari):**
    - The install hint appears. Install via Paylaş → Ana Ekrana Ekle.
    - Launched from the home screen: no browser chrome, the status bar does not overlap the header, and the bottom nav clears the home indicator.
    - Inputs don't zoom, and the keyboard shows a decimal comma.
    - Export via the share sheet → "Dosyalara Kaydet" works.
    - Airplane mode launch works.
15. **Android Chrome:** the "Yükle" prompt works, and steps 2–6 behave the same.

---

## 8. Risks and open questions

**Risks**
- **iOS storage eviction or loss** (also caused by the user clearing Safari data or deleting the home-screen app). Mitigations: `persist()` (honored on iOS 17+; best-effort elsewhere), the 7-day backup reminder, and the share-sheet export. These lower the risk but don't remove it until cloud sync arrives.
- **Separate storage for the Safari tab and the home-screen app on iOS.** Data typed in Safari doesn't appear in the installed app. The install hint warns about this; the user should install before the first real workout.
- **Origin lock-in.** Changing the host, repo name or domain means an empty database, so data has to be moved with export/import. Decide the final URL before real use.
- **Wake Lock in iOS standalone PWAs** was unreliable before iOS 18.4. It is feature-detected and optional.
- **Parallel-agent drift.** Contracts are frozen, stubs exist from Phase 0, and ownership is strict. Any needed contract change goes through the lead.

**Open questions for the user**
1. GitHub username and repo name, which determine the final URL and `BASE_PATH`. Or do you prefer Cloudflare Pages (its own origin, root path)?
2. Weight increment default is 2,5 kg. Do you prefer 1,25 or 5 for some machines? A per-exercise increment could come in v2.
3. Should the progression hint also suggest "add reps" when not all sets hit the top of the range? Currently it only suggests weight increases.
4. Should past sessions allow editing the date (for logging a forgotten workout)? This is not in v1.
5. Should the Leg Press (üstten) and Cable Crunch rows get an intensity note? The seed leaves them blank.
6. v2 candidates: bodyweight tracking, mobility routine, rest timer, per-exercise increment, Supabase sync, light theme.

### Critical Files for Implementation
- src/data/types.ts
- src/data/repository.ts
- src/domain/calc.ts (with src/domain/sessionOps.ts)
- src/features/workout/WorkoutScreen.tsx
- vite.config.ts (base path, PWA manifest, service worker)
