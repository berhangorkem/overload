# SPEC.md — Overload (Personal Fitness Tracking PWA)

> Status: v1 spec, written to be built by 4 implementation agents in parallel (packages A–D), after a short bootstrap step (Phase 0).
> Language: code, identifiers and comments are in English. **The UI is bilingual: Turkish (default) and English, switchable in Settings (§2.4).** Exercise names and other user data (program day titles, intensity text, notes) are never translated.
> The project folder is currently empty.

---

## 0. Glossary and global rules

- **App name:** `Overload` (short name `Overload`). Repo / package name: `overload`.
- **Exercise**: a movement with a stable id (for example `lateral-raise`). All history is keyed by `exerciseId`, so Lateral Raise on Monday and Friday share one history.
- **Program day**: one of the 7 weekdays, holding an ordered list of **program items** (exercise + target sets, rep range, intensity note).
- **Session**: one logged workout. Each session holds **entries**, one per exercise performed, and each entry holds **sets**.
- **RIR**: reps in reserve. "Failure" means training to failure. The intensity note is free text that is shown, not interpreted.
- **e1RM**: estimated 1-rep max, using the Epley formula. Labels: **"Tahmini 1TM"** (tr) / **"Est. 1RM"** (en).
- **Volume**: Σ weightKg × reps over completed sets.

**Rules for every agent (these are hard rules):**
1. Edit only the files your package owns (§6). If you need something from another package, code against the contract in this spec. Do not edit their file.
2. Do not change `package.json` or the lockfile, and do not run `npm install <pkg>`. If a dependency is missing, report it to the lead.
3. Do not run repo-wide formatters (`prettier --write .`, `eslint --fix .`). Format only your own files.
4. If a typecheck error is in a file you don't own, ignore it.
5. If you use git, commit only your own files.
6. Use relative imports (no path aliases).
7. **No hardcoded UI strings.** Every user-visible string is a dictionary key with a TR and an EN value (§2.4), read through `useT()`. This includes every quoted Turkish UI text in this spec: where a screen description quotes Turkish text, that text is the TR value, and the EN value comes from the glossary in §4.6 or follows its wording. It also covers toasts, `aria-label`s, placeholders, sheet titles and default button labels. Turkish (or English) literals for UI text in `.ts`/`.tsx` files outside `src/i18n/` and `src/data/seed.ts` are a bug (a test enforces this, §7.1). Add keys only to the namespace files your package owns (§2.4.2). Use the glossary terms in §4.6 so wording is consistent across packages.
8. **Locale-aware formatting.** Dates, times, numbers, weights, durations, weekday names and muscle-group labels come only from `src/domain/format.ts` and `src/domain/dates.ts` (§3.3), passing `locale` from `useT()`. Never call `toLocaleString`, `toLocaleDateString` or `Intl.*` in components, and never build a decimal string by hand. Input parsing (`parseDecimal`) accepts ',' and '.' whatever the language.
9. **User data is never translated.** Render exercise names, program day titles, intensity text (`RIR 1`, `Failure`) and notes exactly as stored. The only exceptions are the empty-value markers described in §2.1 (`title: ''` on seed rest days, `title: null` on sessions), which are rendered with `dayTitle()` / `sessionTitle()`.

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
| i18n | **No library.** Typed TS dictionaries in `src/i18n/` (§2.4), Turkish default + English | Two languages need ~100 LOC of runtime; a missing translation is a compile error; no bundle cost |

Runtime dependencies: `react`, `react-dom`, `react-router-dom`, `dexie`. No others.
Dev dependencies: `typescript`, `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `@vite-pwa/assets-generator`, `vitest`, `fake-indexeddb`, `@types/react`, `@types/react-dom`.

Use Node 22 LTS locally and in CI.

### 1.2 Hosting: **GitHub Pages** (deployed with GitHub Actions)

- **Free with no usage-based pausing.** Netlify's free tier moved to a credit model in 2025 and pauses sites that run out of credits. Vercel Hobby is limited to non-commercial use and also pauses on overuse. GitHub Pages' soft limits (1 GB site, 100 GB/month) are irrelevant for one user.
- **Longevity.** GitHub Pages has been stable since 2008. The code is already on GitHub, so there is no extra account or vendor.
- **The origin must never change.** IndexedDB is stored per origin. Moving the app to another host or domain starts with an empty database, and the only way across is export/import. Pick the URL once and keep it: `https://<username>.github.io/overload/`.
- **Shared-origin caveat.** All of a user's GitHub Pages project sites share the origin `<username>.github.io`. This is acceptable because they are all the user's own sites. The IndexedDB name `overload` is unique, and the service worker scope is limited to `/overload/`.
- **Equivalent alternative: Cloudflare Pages.** It gives the app its own origin `overload.pages.dev`, unlimited static bandwidth, and needs `BASE_PATH=/`. Choose it if the user prefers its own origin. The code does not change, only `BASE_PATH`.

**Consequences of the base path (all handled in `vite.config.ts`, package D):**
- `base = process.env.BASE_PATH ?? '/'`. The CI workflow sets `BASE_PATH=/overload/`. Local dev uses `/`.
- Manifest `scope`, `start_url` and `id` are all set to `base`.
- The service worker is registered at `${base}sw.js`, so its scope is the base path.
- Asset references in `index.html` (icons) use paths relative to the base. Write them as `%BASE_URL%`-free relative hrefs like `href="favicon.ico"`, or let Vite rewrite them.
- HashRouter means route paths never touch the server path.

---

## 2. Data model

### 2.1 `src/data/types.ts` (FIXED CONTRACT. Phase 0 writes it verbatim. Package A owns it afterwards; changes need lead approval.)

```ts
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
}

export const DEFAULT_SETTINGS: Settings = {
  weightIncrementKg: 2.5,
  lastExportAt: null,
  installHintDismissedAt: null,
  seedVersion: 0,
  language: 'tr',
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
```

### 2.2 Dexie schema (`src/data/db.ts`, package A)

```ts
export const DB_NAME = 'overload';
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
- **Additive changes need no Dexie bump.** `settings` is a key/value table, so a missing `language` row simply falls back to `DEFAULT_SETTINGS.language` ('tr') through the merge in `getSettings()`. `WorkoutSession.title` becoming nullable touches no index. `DB_SCHEMA_VERSION` stays 1, and `BACKUP_FORMAT_VERSION` stays 1 (old backups without `settings.language` are valid, see §3.6). The seed never writes `language`; first run is always Turkish (no `navigator.language` detection).

### 2.3 Sync-readiness (later phase, not built in v1)
- All ids are strings: uuid via `crypto.randomUUID()` with a fallback, or seed slugs.
- Every record has `updatedAt` and `deletedAt`. Deletes are soft (`deletedAt` set) for exercises and sessions. Program days are never deleted.
- The UI only talks to the `Repository` interface and listens through `subscribe()`. A future `SupabaseSyncRepository` can wrap `DexieRepository`: local writes first, then a background push/pull with last-write-wins on `updatedAt`, then `emit({table:'all'})`. No UI change is needed.

### 2.4 i18n (`src/i18n/`, FIXED CONTRACT. Phase 0 writes the core files below verbatim, and the namespace files as stubs. Package D owns the core afterwards; changes need lead approval.)

**Approach.** No i18n library. A tiny typed dictionary system: Turkish is the source of truth, English must have exactly the same keys (a missing or extra key is a compile error), and the language is stored in `Settings.language` and applies immediately without a reload.

**What is translated and what is not.**
- Translated: every UI string, weekday names, muscle-group labels, number/date/time/duration formatting, validation messages, the default titles ("Serbest antrenman" / "Free workout", "Dinlenme" / "Rest day").
- Never translated (user data): exercise names (including the seed's "Leg Press (üstten ayak yerleşimi)"), program day titles, intensity text (`RIR 1`, `Failure`, the quick chips), item and session notes.

**2.4.1 Core files and signatures**

```ts
// src/i18n/locale.ts
export type Locale = 'tr' | 'en';
export const LOCALES: readonly Locale[] = ['tr', 'en'];
export const DEFAULT_LOCALE: Locale = 'tr';
export const LOCALE_TAGS: Record<Locale, string> = { tr: 'tr-TR', en: 'en-US' }; // BCP-47 tags used with Intl
export function isLocale(x: unknown): x is Locale;

// src/i18n/messages.ts  (does not import any dictionary, so there is no type cycle)
export type PluralMessage = { readonly one: string; readonly other: string };
export type Message = string | PluralMessage;
/** Same keys as T. A plain string stays a string, a plural object stays a plural object. */
export type Messages<T> = { [K in keyof T]: T[K] extends string ? string : PluralMessage };

// src/i18n/types.ts
import type { tr } from './tr';
export type TranslationKey = keyof typeof tr;          // 'workout.start', 'domain.day.mon.short', ...
export type TParams = Record<string, string | number>;
export type TFunction = (key: TranslationKey, params?: TParams) => string;
/** A translatable message returned by pure domain code (never a final string). The UI renders t(ref.key, ref.params). */
export interface MessageRef { key: TranslationKey; params?: TParams }

// src/i18n/translate.ts  (pure, no React)
export const LANGUAGE_STORAGE_KEY = 'overload.language';
export function translate(locale: Locale, key: TranslationKey, params?: TParams): string;
export function getLocale(): Locale;               // current UI locale (module state, written by I18nProvider)
export function setCurrentLocale(l: Locale): void;  // called by I18nProvider only
export function tStatic(key: TranslationKey, params?: TParams): string; // translate(getLocale(), ...) for non-React code (class ErrorBoundary)
export function readBootLocale(): Locale;          // localStorage[LANGUAGE_STORAGE_KEY] if a valid Locale, else DEFAULT_LOCALE; never throws

// src/i18n/I18nProvider.tsx
export function I18nProvider(p: { children: React.ReactNode }): JSX.Element;   // must be rendered INSIDE RepositoryProvider
export function useT(): { t: TFunction; locale: Locale };                       // throws without provider
export function useLocale(): { locale: Locale; setLocale: (l: Locale) => Promise<void> };

// src/i18n/repoErrorText.ts
export function repoErrorText(t: TFunction, e: unknown): string;
// RepoError → common.error.<...> (see §2.4.4); anything else → common.error.generic

// src/i18n/index.ts: re-exports everything above (components import from '../../i18n')
```

`translate()` behavior:
- Looks up the dictionary for `locale`. A plural message (`{one, other}`) requires `params.count`; it picks `one` when `new Intl.PluralRules(LOCALE_TAGS[locale]).select(count) === 'one'`, otherwise `other`.
- Interpolation: each `{name}` placeholder (`/\{(\w+)\}/g`) is replaced with `String(params[name])`. Callers pass already formatted strings (`formatKg(…, locale)`); numbers are stringified as they are. An unknown placeholder is left untouched.
- A missing key returns the key itself (and `console.warn` in dev). This cannot happen when typecheck passes.
- Plural examples: `common.setCount` = tr `{ one: '{count} set', other: '{count} set' }`, en `{ one: '{count} set', other: '{count} sets' }`.

`I18nProvider` behavior:
- Initial locale is `readBootLocale()`. It then reads `Settings.language` through `useRepository()` (`getSettings()` on mount and again on every `subscribe` event for `settings` or `all`, no dependency on `useRepoQuery`) and adopts it (the Settings record is the source of truth; `localStorage` is only a boot hint that avoids a flash of Turkish on reload).
- On every locale change it calls `setCurrentLocale`, sets `document.documentElement.lang = locale`, and writes `localStorage` (inside try/catch).
- `setLocale(l)` updates state first (the UI switches immediately), then `await repo.updateSettings({ language: l })`. Because the provider also listens to repo changes, `importAll` / `wipeAll` / future sync update the language too.
- `t` is memoized per locale, so it is safe in dependency arrays.
- Until A1 lands, the Phase 0 `main.tsx` stub may omit `I18nProvider` (the repository glue is still a stub); `translate()` and `tStatic()` work without it.

**2.4.2 Dictionaries: one file per namespace per language (no shared file, so no merge conflicts)**

```
src/i18n/tr/<ns>.ts   source of truth, `as const`
src/i18n/en/<ns>.ts   typed with Messages<typeof tr's export>
src/i18n/tr/index.ts  merges all namespaces into `tr`           (Phase 0, frozen)
src/i18n/en/index.ts  merges into `en: Messages<typeof tr>`      (Phase 0, frozen)
```

| Namespace (key prefix) | Used by | Owner |
|---|---|---|
| `common.*` (shared buttons, counts, error texts) | everyone | D |
| `nav.*` (tab bar) | D | D |
| `pwa.*` (splash, error screens, install hint, update prompt, backup banner) | D | D |
| `domain.*` (weekday names, muscle groups, default titles, durations, validation messages) | everyone, through §3.3 functions | A |
| `today.*`, `workout.*`, `program.*`, `exercises.*` | B screens | B |
| `progress.*`, `history.*`, `settings.*` | C screens | C |

The 11 namespaces are fixed. The two `index.ts` files list all of them and are written in Phase 0, together with one empty stub file per namespace per language, so nobody edits an index. Adding a namespace needs the lead. A package that needs a key in a namespace it does not own puts the key in one of its own namespaces. Duplicating a short word is fine.

```ts
// src/i18n/tr/workout.ts
import type { Message } from '../messages';
export const workout = {
  'workout.finish': 'Bitir',
  'workout.finishSummary.volume': '{value} kg hacim',
  'workout.lastTime': 'Geçen sefer ({date}): {sets}',
  'workout.sets': { one: '{count} set', other: '{count} set' },
} as const satisfies Record<`workout.${string}`, Message>;   // a key outside the namespace prefix is a type error

// src/i18n/en/workout.ts
import type { Messages } from '../messages';
import type { workout as tr } from '../tr/workout';
export const workout: Messages<typeof tr> = {                // missing key, extra key, or string/plural mismatch is a type error
  'workout.finish': 'Finish',
  'workout.finishSummary.volume': '{value} kg volume',
  'workout.lastTime': 'Last time ({date}): {sets}',
  'workout.sets': { one: '{count} set', other: '{count} sets' },
};

// src/i18n/tr/index.ts
import { common } from './common'; /* nav, pwa, domain, today, workout, program, exercises, progress, history, settings */
export const tr = { ...common, ...nav, ...pwa, ...domain, ...today, ...workout, ...program, ...exercises, ...progress, ...history, ...settings } as const;
// src/i18n/en/index.ts: same imports from the en files; export const en: Messages<typeof tr> = { ...common, ... };
```
Rules:
- Keys are flat dotted strings, `<namespace>.<camelCase>` with optional dotted sub-groups (`workout.menu.swap`).
- A key that depends on a count is a plural object in **both** languages (in `tr`, `one` and `other` are equal). Its `count` param is required.
- A message never contains HTML or markup. Text with inline emphasis is split into several keys (see InstallHint, §4.5).
- Placeholder names must be identical in tr and en (a test checks this).
- Emoji or symbols that are part of a string (`↑`, `✓`, `🏆`) stay in the string in both languages.

**2.4.3 Persistence and `<html lang>`**
- `Settings.language` is stored in the existing settings table like any other setting (§2.1, §2.2). Default `'tr'`.
- `<html lang="tr">` in `index.html` is the static initial value. `I18nProvider` rewrites `document.documentElement.lang` at runtime.
- The PWA manifest stays `lang: 'tr'`. It is static and cannot follow the in-app language, and that is accepted.
- `localStorage['overload.language']` is a boot hint only; the Settings row wins.
- `wipeAll()` keeps `language` (it is a UI preference, not data). `importAll()` applies the file's `settings.language` (defaulting to `'tr'` when the file has none).

**2.4.4 Seed keys that Phase 0 writes (tr + en) so every package compiles and shares wording**
- `common.*`: `back`, `cancel`, `ok`, `save`, `delete`, `edit`, `close`, `notFound`, `saveFailed`, `exerciseCount` (plural), `setCount` (plural), `volumeKg` (`{value} kg hacim` / `{value} kg volume`), `error.generic`, `error.notFound`, `error.activeSession`, `error.invalidBackup`, `error.storage`, `error.quota`, `error.nameBlank`, `error.nameDuplicate`.
- `domain.*`: `day.<mon|tue|wed|thu|fri|sat|sun>.<short|long>` (14 keys), `muscle.<chest|shoulders|back|biceps|triceps|legs|abs|other>` (8 keys), `freeWorkout`, `restDay`, `duration.hm` (`{h} sa {m} dk` / `{h} h {m} min`), `duration.m` (`{m} dk` / `{m} min`), `validation.targetSets`, `validation.repMin`, `validation.repMax`, `validation.repRange` (each with the numeric bounds as params).
- `repoErrorText` mapping: `NOT_FOUND`, `ACTIVE_SESSION_EXISTS`, `INVALID_BACKUP`, `STORAGE` map to the `common.error.*` key of the same meaning. `STORAGE` with message `'QUOTA_EXCEEDED'` → `error.quota`; `VALIDATION` with message `'NAME_BLANK'` / `'NAME_DUPLICATE'` → `error.nameBlank` / `error.nameDuplicate`; anything else → `error.generic`.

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
  updateSettings(patch: Partial<Settings>): Promise<Settings>;   // VALIDATION if patch.language is not in LOCALES

  // ---- backup ----
  exportAll(): Promise<BackupFile>;
  /** Validates + migrates; on success REPLACES all data in one transaction; emits {table:'all'}. INVALID_BACKUP on failure (data untouched). */
  importAll(raw: unknown): Promise<ImportResult>;
  /** Deletes everything and re-seeds. Keeps Settings.language (UI preference, not data); every other setting resets. */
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
// title = day?.title.trim() || null (never a translated string); a null day gives a free session with title null
```

`src/domain/programOps.ts`
```ts
export function addProgramItem(day: ProgramDay, exerciseId: string, t?: Partial<Omit<ProgramItem,'id'|'exerciseId'>>): ProgramDay; // defaults 2 × 8-10, '' , ''
export function updateProgramItem(day: ProgramDay, itemId: string, patch: Partial<Omit<ProgramItem,'id'>>): ProgramDay;
export function removeProgramItem(day: ProgramDay, itemId: string): ProgramDay;
export function moveProgramItem(day: ProgramDay, itemId: string, dir: -1 | 1): ProgramDay;
export function validateProgramItem(item: ProgramItem): MessageRef | null; // MessageRef (§2.4) with a domain.validation.* key, or null. Never a final string: UI shows t(ref.key, ref.params)
// targetSets 1..10 int; repMin 1..50 int; repMax >= repMin, <= 50
```

`src/domain/dates.ts`
```ts
export function todayLocal(now?: Date): LocalDate;            // 'YYYY-MM-DD' local
export function dayKeyForDate(d: Date): DayKey;               // JS getDay 0=Sun → 'sun'
export function parseLocalDate(s: LocalDate): Date;           // local midnight
export function dayLabel(key: DayKey, form: 'short' | 'long', locale: Locale): string;
// thin wrapper: translate(locale, `domain.day.${key}.${form}`)  (replaces the old DAY_LABELS constant)
// tr: mon {Pzt, Pazartesi} tue {Sal, Salı} wed {Çar, Çarşamba} thu {Per, Perşembe} fri {Cum, Cuma} sat {Cmt, Cumartesi} sun {Paz, Pazar}
// en: mon {Mon, Monday} tue {Tue, Tuesday} wed {Wed, Wednesday} thu {Thu, Thursday} fri {Fri, Friday} sat {Sat, Saturday} sun {Sun, Sunday}
```

`src/domain/format.ts`: **every function that produces user-visible text takes a required `locale: Locale` parameter** (from `useT()`). It is the second parameter, right after the value and before any optional parameter. There are no defaults, so a forgotten locale is a compile error. Intl tags come from `LOCALE_TAGS` (tr → `tr-TR`, en → `en-US`). Tests assume Node 22 with full ICU.
```ts
import type { Locale } from '../i18n/locale';
export function formatKg(n: number, locale: Locale): string;       // max 2 fraction digits, no unit. tr 82.5 → '82,5'; en 82.5 → '82.5'
export function formatNumber(n: number, locale: Locale, maxFrac?: number): string; // tr 12500 → '12.500'; en 12500 → '12,500'
export function formatDate(d: LocalDate, locale: Locale): string;      // tr '12 Ara 2026'; en 'Dec 12, 2026'
export function formatDateShort(d: LocalDate, locale: Locale): string; // tr '12 Ara'; en 'Dec 12'
export function formatMonthYear(d: LocalDate, locale: Locale): string; // tr 'Aralık 2026'; en 'December 2026' (history month headers)
export function formatTime(iso: ISODateTime, locale: Locale): string; // device time zone. tr '18:42'; en '6:42 PM'
export function formatDuration(min: number, locale: Locale): string;  // tr '1 sa 5 dk' / '48 dk'; en '1 h 5 min' / '48 min' (keys domain.duration.*)
export function formatSets(sets: PerformedSet[], locale: Locale): string; // tr '80×6, 82,5×5'; en '80×6, 82.5×5' (kg omitted; uses formatKg)
export function parseDecimal(s: string): number | null;
// LOCALE-INDEPENDENT: accepts ',' or '.' as the decimal separator whatever the UI language; trims; '' → null; NaN → null.
// No thousands-separator support ('1.234' parses as 1.234).
export function normalizeForSearch(s: string): string;
// LOCALE-INDEPENDENT: toLocaleLowerCase('tr'), ı→i ş→s ğ→g ü→u ö→o ç→c, trim. Exercise names are data, so search folds Turkish diacritics in both UI languages.
export function muscleGroupLabel(g: MuscleGroup, locale: Locale): string;  // translate(locale, `domain.muscle.${g}`); replaces the old MUSCLE_GROUP_LABELS constant
// tr: chest Göğüs, shoulders Omuz, back Sırt, biceps Biceps, triceps Triceps, legs Bacak, abs Karın, other Diğer
// en: chest Chest, shoulders Shoulders, back Back, biceps Biceps, triceps Triceps, legs Legs, abs Abs, other Other
export function dayTitle(day: Pick<ProgramDay, 'id' | 'title' | 'isRest'>, locale: Locale): string;
// day.title.trim() || (day.isRest ? translate(locale, 'domain.restDay') : dayLabel(day.id, 'long', locale))
export function sessionTitle(s: Pick<WorkoutSession, 'title' | 'dayKey'>, locale: Locale): string;
// s.title ?? (s.dayKey ? dayLabel(s.dayKey, 'long', locale) : translate(locale, 'domain.freeWorkout'))
```

`src/domain/ids.ts`: `export function newId(): string;` (uses `crypto.randomUUID` when present, otherwise an RFC4122 v4 fallback built on `crypto.getRandomValues`).

### 3.4 Internal implementation notes for A (not consumed directly by others)
- `src/data/queries.ts` holds pure functions over arrays of sessions: `lastPerformanceFrom`, `historyFrom`, `summariesFrom`. **Both** `DexieRepository` and `MemoryRepository` use them, so the two behave the same.
  - If one exercise appears in several entries of one session, merge their sets into one history point and one LastPerformance.
  - "Last" means the newest completed session by (`date` desc, `startedAt` desc), skipping `excludeSessionId`, and only counting sessions with ≥1 done set for that exercise.
- Dexie queries: `db.sessions.where('exerciseIds').equals(id).toArray()`, then filter `status==='completed' && deletedAt===null`.
- `MemoryRepository` stores data in-memory with the same seed and the same `subscribe` semantics. It is used by `VITE_REPO=memory`, B/C development before Dexie lands, and tests.
- Every write emits a change event *after* commit. `importAll` and `wipeAll` emit `{table:'all'}`.
- Wrap Dexie errors as `RepoError('STORAGE', …)`. QuotaExceededError becomes `RepoError('STORAGE', 'QUOTA_EXCEEDED')`. Error messages are English identifiers; user-facing text is produced by `repoErrorText` (§2.4).

### 3.5 Seed (`src/data/seed.ts`, package A)

`export const SEED_VERSION = 1; export function seedExercises(nowIso): Exercise[]; export function seedProgram(nowIso): ProgramDay[];`

Exercises. Names stay exactly as the user wrote them, and are never translated (§0 rule 9).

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
- **thu**, 4, title `''`, isRest true, items []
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
- **sun**, 7, title `''`, isRest true, items []

The day titles above are the user's own data and stay Turkish in both UI languages. The two rest days are seeded with an empty title as a marker; the UI renders them with `dayTitle()` ("Dinlenme" / "Rest day"). Sessions snapshot `title` as `null` for free workouts and for days with an empty title (§2.1), so no translated text is ever persisted.

### 3.6 Backup (`src/data/backup.ts`, package A)
```ts
export function isBackupFile(x: unknown): x is BackupFile;           // structural guard
export function migrateBackup(raw: unknown): BackupFile;             // throws RepoError('INVALID_BACKUP', <English identifier, e.g. 'WRONG_APP'>)
export function backupFileName(now?: Date): string;                  // 'overload-backup-2026-12-12.json'
```
Validation checks:
- `app === 'overload'`
- `formatVersion` is a known version
- arrays exist
- every exercise, programDay and session has a string `id`
- `programDays.length === 7`
- every session's `entries[].exerciseId` refers to an exercise present in the file
- numbers are finite
- `settings.language`, when present, is in `LOCALES`. A backup without it is valid and gets `'tr'` (no `formatVersion` bump, the change is additive)
- every session `title` is a string or `null`. On import, a legacy `title` equal to `'Serbest antrenman'` with `dayKey === null` is normalized to `null`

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
- **Bottom tab bar** (D) has 5 tabs, each with an icon and label: Bugün `/today`, Program `/program`, İlerleme `/progress`, Geçmiş `/history`, Ayarlar `/settings`. Labels come from `nav.today`, `nav.program`, `nav.progress`, `nav.history`, `nav.settings` (Turkish shown here; English in §4.6).
  - Active state follows the first path segment (`/workout` belongs to Bugün).
  - Icons are inline SVG in `BottomNav.tsx`, with no icon library.
  - When an input or textarea is focused, the bar is hidden with `body:has(input:focus, textarea:focus) .bottom-nav { display:none }`, so the iOS keyboard never pushes it into the content.
  - If an in-progress session exists, the Bugün tab shows a small accent dot. D reads this with `useRepoQuery(r => r.getActiveSession(), [])`.

### 4.2 Shared UI primitives (package D, `src/components/ui/`, signatures FIXED)

```ts
// PageHeader.tsx — sticky, includes safe-area top padding
export function PageHeader(p: { title: string; subtitle?: string; backTo?: string; right?: React.ReactNode }): JSX.Element;
// backTo renders a '‹ <t('common.back')>' button (label and aria-label from common.back: 'Geri' / 'Back') that navigates to that route.

// BottomSheet.tsx — modal sheet from bottom, backdrop click / Escape closes, focus trapped, max-height 85dvh, scrollable, safe-area bottom padding. Rendered via portal into document.body.
export function BottomSheet(p: { open: boolean; title?: string; onClose: () => void; children: React.ReactNode }): JSX.Element | null;

// ConfirmSheet.tsx — built on BottomSheet
export function ConfirmSheet(p: { open: boolean; title: string; message?: string; confirmLabel: string;
  cancelLabel?: string /* default t('common.cancel'): 'Vazgeç' / 'Cancel' */; destructive?: boolean; onConfirm: () => void; onCancel: () => void }): JSX.Element | null;

// EmptyState.tsx
export function EmptyState(p: { title: string; description?: string; action?: React.ReactNode }): JSX.Element;

// SegmentedControl.tsx — horizontally scrollable pill group, each option min 44px tall
export function SegmentedControl<T extends string>(p: { options: { value: T; label: string }[]; value: T;
  onChange: (v: T) => void; ariaLabel: string }): JSX.Element;

// toast.ts / ToastHost.tsx
export function toast(message: string, opts?: { kind?: 'info' | 'success' | 'error'; durationMs?: number /* 2500 */ }): void;
export function ToastHost(): JSX.Element; // mounted once by App, above bottom nav
```

Primitives contain no hardcoded text: default labels and `aria-label`s (back, cancel, close) come from `common.*` through `useT()`; every other string arrives as an already translated prop. `toast()` and `ConfirmSheet` take final strings, so callers always pass `t(...)`.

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
1. If `getActiveSession()` returns a session, show a prominent card at the top: "Devam eden antrenman", the session title (`sessionTitle(session, locale)`), a start time like "Başlangıç 18:42" (`formatTime(startedAt, locale)`; en "Started 6:42 PM"), a primary button "Devam Et" that goes to `/workout/:id`, and a ghost button "İptal et" that opens a ConfirmSheet ("Antrenman silinsin mi?", destructive) and calls `deleteSession`. Below this card, do not show the start UI.
2. Otherwise:
   - A day chip row with 7 chips (`dayLabel(key, 'short', locale)`: Pzt…Paz / Mon…Sun). The default selection is `dayKeyForDate(new Date())`.
   - The header shows `dayLabel(key, 'long', locale)` plus `dayTitle(day, locale)`.
   - If the selected day is a rest day: show `EmptyState` "Bugün dinlenme günü" with the description "Başka bir gün seçerek yine de antrenman yapabilirsin."
   - Otherwise show a preview list of the items: exercise name, the target formatted `2 × 5–6 · RIR 1`, and on a second muted line "Son: 80×6, 80×5 · 3 Ara" from `getLastPerformances` (`formatSets` + `formatDateShort`; en "Last: 80×6, 80×5 · Dec 3"). If a progression hint applies, add the badge `↑ 82,5 kg` (`formatKg`; en `↑ 82.5 kg`).
   - Show a sticky bottom primary button `btn-lg btn-block` "Antrenmanı Başlat". It calls `startSession(dayKey)` and navigates to `/workout/:id`.
   - Show a secondary link button "Serbest antrenman" that calls `startSession(null)`.
   - Items with an empty program day are fine: the session starts empty and the user adds exercises.

**WorkoutScreen `/workout/:sessionId`**
- Loading: `getSession(id)` once into **local state** (`useState<WorkoutSession>`).
  - Do not re-render inputs from `useRepoQuery` while the user is typing.
  - Each edit runs: apply a `sessionOps` function → `setSession(next)` → `repo.saveSession(next)`. On failure, show `toast(t('common.saveFailed'), {kind:'error'})`.
  - Note text saves are debounced by 500 ms. Set saves are immediate.
- `getLastPerformances(exerciseIds, { excludeSessionId })` and `getSettings()` are read with `useRepoQuery`.
- **Header:** `sessionTitle(session, locale)`, `formatDate(date, locale)`, a running timer "mm:ss" or `formatDuration` ("1 sa 5 dk" / "1 h 5 min") from `startedAt` that updates every 30 s, and a right-side button "Bitir".
- **Entry card** (`ExerciseEntryCard`), one per entry, all expanded and stacked:
  - Line 1: exercise name (bold), plus a `⋯` menu button (`.btn-icon`, aria-label "Seçenekler").
  - Line 2 (muted): `Hedef: 2 × 5–6 · RIR 1`. If `source==='swap'`, append "(yerine: <original name>)".
  - Line 3 (muted, only if a LastPerformance exists): `Geçen sefer (3 Ara): 80×6, 80×5` (`formatDateShort`, `formatSets`; en `Last time (Dec 3): 80×6, 80×5`).
  - Progression badge: if `progressionHint(last.sets, entry.targetSets, entry.repMax, settings.weightIncrementKg)` returns a hint, show `.badge-accent` with "↑ Ağırlığı artır: 82,5 kg dene".
  - **Set rows** (`SetRow`). Grid: `[#] [kg stepper] [tekrar stepper] [✓]`, fitting 343 px of content width at 375 px.
    - `NumberStepper` is `[−] [input] [+]`. Buttons are 40×48 and the input is ≥56 px wide.
    - The weight input uses `inputMode="decimal"` and steps by `settings.weightIncrementKg`.
    - The reps input uses `inputMode="numeric"` and steps by 1.
    - The stepper never goes below 0, and below 1 for reps.
    - Inputs keep a draft *string*. Commit with `parseDecimal` on blur, on Enter, or on any ± tap. **Turkish iOS keyboards type ',' as the decimal separator, so parseDecimal must accept it.** Parsing accepts ',' and '.' in both UI languages; committed values are displayed with the locale's separator (`formatKg`: '82,5' in tr, '82.5' in en).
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
  - It shows `sessionStats`: "5 egzersiz · 14 set · 8.420 kg hacim · 52 dk" (en "5 exercises · 14 sets · 8,420 kg volume · 52 min"), built from `common.exerciseCount`, `common.setCount`, `common.volumeKg` and `formatDuration`, joined with ' · '.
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
- A BottomSheet containing a search input (autofocus) and a list of exercises grouped by `muscleGroupLabel(group, locale)`, filtered with `normalizeForSearch`.
- If the query has no exact match, show a final row "+ Yeni egzersiz: "<query>"". It opens an inline muscle-group chip selector, then calls `createExercise` and passes the result to `onPick`.

**ProgramScreen `/program`**
- A list of 7 days: `dayLabel(key, 'long', locale)`, `dayTitle(day, locale)`, and either `common.exerciseCount` ("N egzersiz" / "N exercises") or the rest label ("Dinlenme" / "Rest day"). Tap → `/program/:dayKey`.

**ProgramDayScreen `/program/:dayKey`**
- Loads the day into local state. Each change saves immediately with `saveProgramDay`.
- Editable title input (user data; an empty title is allowed and renders as `dayTitle()`. The translated fallback text is never written into `title`). A rest-day toggle "Dinlenme günü".
  - Turning rest ON when the day has items asks for confirmation. The items are kept but hidden. `isRest` only affects the Today default.
- Item list. Each row shows the name and `2 × 5–6 · RIR 1`, plus ↑ and ↓ `.btn-icon`s for reordering. Drag-and-drop is deliberately not used because it is unreliable on touch.
  - Tapping a row opens `ProgramItemEditor`, a BottomSheet with:
    - "Set sayısı" stepper
    - "Tekrar aralığı" with min and max steppers
    - "Yoğunluk" text input plus quick chips: "RIR 1", "RIR 1-2", "RIR 1-Failure", "Failure", "—" (clear). The chip values are data: stored as typed and identical in both languages. Only the "Yoğunluk" label and the clear chip's `aria-label` are translated.
    - "Not"
    - "Kaydet", and "Programdan kaldır" (danger, with confirm)
  - Validation messages: render `t(ref.key, ref.params)` for the `MessageRef` returned by `validateProgramItem`.
- "+ Egzersiz ekle" → ExercisePicker → `addProgramItem`.
- Footer link "Bu değişiklikler geçmiş antrenmanları etkilemez." (muted info text)

**Package B i18n.** B writes `src/i18n/{tr,en}/{today,workout,program,exercises}.ts`. All strings quoted above are TR values; EN values follow §4.6 (for example "Start Workout", "Resume", "Finish", "Last time (Dec 3): 80×6, 80×5", "↑ Increase weight: try 82.5 kg", "Free workout", "Rest day"). Exercise names, day titles and intensity text are rendered untranslated.

### 4.4 Package C screens (progress, history, settings)

**ProgressScreen `/progress`**
- A search input and a list from `getExerciseSummaries()`.
- Each row shows the name, `muscleGroupLabel(group, locale)`, and a muted line "Son: 3 Ara · En ağır: 85 kg × 6" (`formatDateShort`, `formatKg`; en "Last: Dec 3 · Heaviest: 85 kg × 6").
- Exercises never performed appear at the bottom with the muted text "Henüz kayıt yok".
- Tap → `/progress/:exerciseId`.

**ExerciseProgressScreen `/progress/:exerciseId`**
- PageHeader shows the exercise name with `backTo="/progress"`. The right-side button "Düzenle" opens a sheet to rename the exercise and change its muscle group (`updateExercise`).
- `SegmentedControl` for the metric: "En ağır set" (topWeightKg), "Tahmini 1TM" (bestE1RM), "Hacim" (volumeKg); en "Top set", "Est. 1RM", "Volume".
- `SegmentedControl` for the range: "3 Ay", "6 Ay", "1 Yıl", "Tümü" (en "3 mo", "6 mo", "1 yr", "All"). Default is "Tümü" if there are ≤ 30 points, otherwise "6 Ay".
- **LineChart** (`src/features/progress/LineChart.tsx`, C):
  ```ts
  export interface ChartPoint { x: number /* epoch ms */; y: number; label: string /* tooltip text */ }
  export function LineChart(p: { points: ChartPoint[]; height?: number /* 220 */; formatY: (n: number) => string;
    formatX: (ms: number) => string; ariaLabel: string }): JSX.Element;
  ```
  - Responsive width: measure the container with ResizeObserver.
  - The x scale is a time scale. The y scale is nice-rounded with 4 gridlines and a 10% pad, and never goes below 0 unless the data does.
  - Draw a polyline plus point dots (r=4). The last point is highlighted with `--accent`.
  - Tap or pointer near a point (nearest by x) selects it. Show a vertical guide and a tooltip card with the label, for example "3 Ara · 85 kg × 6 · 1TM 102" (en "Dec 3 · 85 kg × 6 · 1RM 102"). `LineChart` has no locale logic: `ExerciseProgressScreen` passes `formatX={ms => formatDateShort(…, locale)}`, `formatY` with `formatKg`/`formatNumber`, the point labels and the `ariaLabel`, all already translated.
  - Show at most 4 x-axis labels.
  - 0 points → EmptyState "Henüz veri yok". 1 point → a single dot plus the value text.
  - A visually hidden `<table>` lists the values for accessibility.
- **Kişisel rekorlar** card (`PRList`), from `computeRecords(history)`. Three rows:
  - "En ağır set: 85 kg × 6 — 3 Ara"
  - "Tahmini 1TM: 102 kg (85×6) — 3 Ara"
  - "En yüksek hacim: 1.530 kg — 28 Kas"
  - en: "Top set: 85 kg × 6 — Dec 3", "Est. 1RM: 102 kg (85×6) — Dec 3", "Highest volume: 1,530 kg — Nov 28" (card title "Personal records").
- **Geçmiş** list for this exercise, newest first: `formatDate`, `formatSets(sets, locale)`, and the note in muted text. Tap → `/history/:sessionId`.

**HistoryScreen `/history`**
- Paginated with `listSessions({limit:30, offset})` and a "Daha fazla" button.
- Rows are grouped by month header ("Aralık 2026"; `formatMonthYear`, en "December 2026").
- Each row shows `formatDate`, `sessionTitle(session, locale)`, and a muted line from `sessionStats`: "6 egzersiz · 14 set · 8.420 kg" (en "6 exercises · 14 sets · 8,420 kg", from `common.exerciseCount`/`common.setCount` and `formatNumber`).
- Empty: EmptyState "Henüz antrenman yok" with an action button "Antrenmana başla" that goes to `/today`.

**SessionDetailScreen `/history/:sessionId`**
- Header shows the title and date, with `backTo="/history"`.
- A stats row (duration, sets, volume) and the session note.
- For each entry: the name (plus "(yerine: X)" if swapped), the sets listed "1. 80 kg × 6", the e1RM of the best set (muted), and the entry note. Entries with no sets show "Atlandı".
- Buttons:
  - "Düzenle" → `/workout/:sessionId`
  - "Sil" → ConfirmSheet ("Bu antrenman silinsin mi? Bu işlem geri alınamaz.", destructive) → `deleteSession` → navigate to `/history`

**SettingsScreen `/settings`**
1. **Dil / Language** section (first, so the control is easy to find even when the UI is in the wrong language)
   - A `SegmentedControl<Locale>` with `ariaLabel` "Dil / Language" and two options labelled with their own names: "Türkçe" (`tr`) and "English" (`en`). These labels are identical in both languages. The section title is the bilingual text "Dil / Language" in both languages.
   - The value is `useLocale().locale`. `onChange` calls `setLocale(v)`: the whole UI switches immediately, with no reload and no confirmation, and the choice is saved in `Settings.language` (§2.4).
2. **Yedekleme** section
   - "Son yedek: 3 Ara 2026" (`formatDate`; en "Last backup: Dec 3, 2026"), or "Hiç yedek alınmadı" shown with `.badge-warning`.
   - **"Dışa aktar (JSON)"**:
     - Run `exportAll()`, then `JSON.stringify(file, null, 2)`, then build a Blob of type `application/json`.
     - If `navigator.canShare?.({ files: [file] })`, call `navigator.share({ files:[new File([blob], backupFileName(), {type:'application/json'})], title: t('settings.backup.shareTitle') /* 'Antrenman yedeği' / 'Workout backup' */ })`. This is the iOS standalone path, where the user picks "Dosyalara Kaydet". An AbortError from share means the user cancelled, so stay silent.
     - Otherwise use an `<a download>` object-URL fallback.
     - On success, run `updateSettings({ lastExportAt: now })` and `toast('Yedek oluşturuldu', {kind:'success'})`.
   - **"İçe aktar"**:
     - Use a hidden `<input type="file" accept="application/json,.json">`, then `file.text()`, then `JSON.parse`.
     - Show a ConfirmSheet: "Mevcut tüm veriler bu yedekle değiştirilecek." with a summary of the counts from the parsed file. Use `destructive` and the label "Değiştir".
     - Then call `importAll`. On success, toast "Yedek geri yüklendi". On `INVALID_BACKUP` or a parse error, toast "Geçersiz yedek dosyası" with `kind:'error'`.
3. **Depolama** section, from `getStorageStatus()`:
   - "Kalıcı depolama: Açık ✓ / Kapalı" (use a text checkmark, not an emoji) and "Kullanım: 1,2 MB" (`formatNumber(mb, locale, 1)`; en "Usage: 1.2 MB").
   - If not persisted and supported, show the button "Kalıcı depolama iste", which calls `requestPersistentStorage()` and then re-reads the status.
   - If not supported, show the text "Bu tarayıcı kalıcı depolamayı desteklemiyor. Düzenli yedek almayı unutma."
   - Always show this muted note: "iPhone'da Safari, uzun süre kullanılmayan sitelerin verilerini silebilir. Ana ekrana eklenmiş uygulamayı kullan ve düzenli yedek al."
4. **Antrenman** section: "Ağırlık artışı" `SegmentedControl` with options 1 / 1,25 / 2,5 / 5 kg (labels built with `formatKg(v, locale)`: "1,25 kg" in tr, "1.25 kg" in en), saved with `updateSettings({weightIncrementKg})`.
5. **Program** section: "Programı varsayılana sıfırla" → ConfirmSheet → `resetProgramToSeed()`.
6. **Tehlikeli bölge** section: "Tüm verileri sil". It needs two confirmations; the second asks the user to type the confirmation word of the current language (`settings.wipeWord`: "SİL" in tr, "DELETE" in en). Both sides are compared through `normalizeForSearch`, so case and diacritics are forgiven. Then call `wipeAll()` (which keeps the selected language).
7. Footer: "Sürüm {__APP_VERSION__}" (`settings.version` with a `{version}` param; en "Version {version}"). `__APP_VERSION__` is a global string `define`d by D in `vite.config.ts` and declared in `src/vite-env.d.ts`.

Export reminder: package D's `AppLayout` shows a dismissible top banner "Son yedeğin üzerinden 7 günden fazla geçti. Ayarlar > Dışa aktar" when **all** of the following hold:
- ≥ 1 completed session exists
- `lastExportAt` is null or older than 7 days
- the route is not `/workout/*`

Dismissal lasts for the in-memory session only.

**Package C i18n.** C writes `src/i18n/{tr,en}/{progress,history,settings}.ts`. All quoted strings are TR values; EN values follow §4.6 (for example "Heaviest set", "Personal records", "No workouts yet", "Start a workout", "Skipped", "Export (JSON)", "Import", "Replace", "Invalid backup file", "Backup restored"). Every date, weight, number and duration goes through the §3.3 functions with `locale`. `MuscleGroup` chips and labels use `muscleGroupLabel`.

### 4.5 Package D: app shell and PWA behavior
- **`main.tsx` startup:**
  1. Render a splash containing only the `pwa.loading` text ("Yükleniyor…" / "Loading…"), via `translate(readBootLocale(), 'pwa.loading')` because no provider exists yet.
  2. `const repo = await createRepository()`.
  3. Render `<RepositoryProvider repo={repo}><I18nProvider><App/></I18nProvider></RepositoryProvider>`. `I18nProvider` must sit inside `RepositoryProvider` because it reads `Settings.language`.
  4. Fire-and-forget `requestPersistentStorage()`, only if `getStorageStatus()` says it is not yet persisted.
  - If `createRepository` throws, render the error screen "Veriler açılamadı" (texts via `translate(readBootLocale(), …)`) with the error message and a "Yeniden dene" button that reloads. This can happen, for example, in private mode.
- **`App.tsx`:** HashRouter, routes, `AppLayout` (Outlet, `BottomNav`, `ToastHost`, `InstallHint`, `UpdatePrompt`, export banner), and an `ErrorBoundary` with the fallback "Bir şeyler ters gitti" plus a "Yenile" button (a class component, so it reads text with `tStatic`).
- **`InstallHint`:**
  - iOS Safari and not standalone. Detect iOS with `/iPhone|iPad|iPod/` or (`navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1`). Detect standalone with `navigator.standalone === true || matchMedia('(display-mode: standalone)').matches`.
    - Show a bottom card above the nav: "Uygulamayı yükle: Safari'de **Paylaş** simgesine dokun, ardından **Ana Ekrana Ekle**'yi seç." Include an inline share-icon SVG. The bold words are separate keys (`pwa.install.ios.before`, `pwa.install.ios.share`, `pwa.install.ios.middle`, `pwa.install.ios.addToHome`, `pwa.install.ios.after`) wrapped in `<strong>` by the component; dictionaries never contain markup.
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
- **Language:** D mounts `I18nProvider` (§2.4), so `document.documentElement.lang` follows `Settings.language`. BottomNav labels, the backup banner, InstallHint, UpdatePrompt, ErrorBoundary and the splash all use `nav.*` / `pwa.*` / `common.*` keys. The backup banner ("Son yedeğin üzerinden 7 günden fazla geçti…") is `pwa.backupReminder`.
- **`index.html` head:**
  - `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`
  - `<meta name="theme-color" content="#0f1115">`
  - `<meta name="apple-mobile-web-app-capable" content="yes">`
  - `<meta name="mobile-web-app-capable" content="yes">`
  - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`
  - `<meta name="apple-mobile-web-app-title" content="Overload">`
  - `<link rel="apple-touch-icon" href="apple-touch-icon-180x180.png">`
  - `<link rel="icon" href="favicon.ico" sizes="48x48">`
  - `<link rel="icon" href="icon.svg" type="image/svg+xml">`
  - `<html lang="tr">` (static initial value, correct for the default language; `I18nProvider` rewrites it at runtime)
  - `<title>Overload</title>`
- **Manifest** (via vite-plugin-pwa):
  - `name: 'Overload'`, `short_name: 'Overload'`, `lang: 'tr'` (the manifest is static and cannot follow the in-app language; it stays `'tr'`)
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
  - Steps: checkout, setup-node 22 with npm cache, `npm ci`, `npm test -- --run`, `BASE_PATH=/overload/ npm run build`, `actions/upload-pages-artifact` (path `dist`), `actions/deploy-pages`.
  - The README section, written by D, tells the user to set Settings → Pages → Source to "GitHub Actions".
  - If the repo is named differently, change `BASE_PATH` here. That is the only place.
- `public/.nojekyll` is not needed with the Actions deploy, but it is harmless; include it.

### 4.6 UI glossary, TR / EN (use these exact terms; each row is a dictionary key pair)

| TR | EN |
|---|---|
| **Tabs** | |
| Bugün | Today |
| Program | Program |
| İlerleme | Progress |
| Geçmiş | History |
| Ayarlar | Settings |
| **Actions** | |
| Antrenmanı Başlat | Start Workout |
| Devam Et | Resume |
| İptal et (discard the in-progress workout) | Discard |
| Bitir | Finish |
| Kaydet ve bitir | Save and finish |
| Kaydet | Save |
| Vazgeç | Cancel |
| Sil | Delete |
| Düzenle | Edit |
| Geri | Back |
| Set ekle | Add set |
| Egzersiz ekle | Add exercise |
| Egzersizi değiştir | Swap exercise |
| Bu antrenmandan kaldır | Remove from this workout |
| Programdan kaldır | Remove from program |
| Yukarı taşı / Aşağı taşı | Move up / Move down |
| Not ekle | Add note |
| Dışa aktar / İçe aktar | Export / Import |
| Değiştir (confirm of import) | Replace |
| Güncelle | Update |
| Yükle | Install |
| Tamam | OK |
| **Labels** | |
| Set | Set |
| Tekrar | Reps |
| kg | kg |
| Hedef | Target |
| Geçen sefer | Last time |
| Son | Last |
| Yoğunluk | Intensity |
| Not | Note |
| Antrenman notu | Workout note |
| Dinlenme günü / Dinlenme | Rest day |
| Serbest antrenman | Free workout |
| Devam eden antrenman | Workout in progress |
| Hacim | Volume |
| En ağır set | Top set (Heaviest set in the progress list) |
| Tahmini 1TM (short: 1TM) | Est. 1RM (short: 1RM) |
| Kişisel rekorlar | Personal records |
| En yüksek hacim | Highest volume |
| Yeni rekor! | New record! |
| Ağırlığı artır | Increase weight |
| Atlandı | Skipped |
| Henüz kayıt yok | No records yet |
| Bulunamadı | Not found |
| Yükleniyor… | Loading… |
| Yeni sürüm hazır | New version available |
| Yedekleme / Depolama / Tehlikeli bölge | Backup / Storage / Danger zone |
| Kalıcı depolama | Persistent storage |
| Son yedek | Last backup |
| Dil | Language (the control itself is titled "Dil / Language" in both languages; options "Türkçe" and "English" in both) |
| **Weekdays (short / long)** | |
| Pzt / Pazartesi, Sal / Salı, Çar / Çarşamba, Per / Perşembe | Mon / Monday, Tue / Tuesday, Wed / Wednesday, Thu / Thursday |
| Cum / Cuma, Cmt / Cumartesi, Paz / Pazar | Fri / Friday, Sat / Saturday, Sun / Sunday |
| **Muscle groups** | |
| Göğüs, Omuz, Sırt, Biceps, Triceps, Bacak, Karın, Diğer | Chest, Shoulders, Back, Biceps, Triceps, Legs, Abs, Other |
| **Units and format** | |
| `80 kg × 6`, compact `80×6` | `80 kg × 6`, compact `80×6` |
| decimal comma `82,5` | decimal point `82.5` |
| thousands dot `8.420` | thousands comma `8,420` |
| dates `3 Ara 2026`, short `3 Ara`, month `Aralık 2026` | dates `Dec 3, 2026`, short `Dec 3`, month `December 2026` |
| durations `1 sa 5 dk`, `48 dk` | durations `1 h 5 min`, `48 min` |
| counts `5 egzersiz · 14 set` | counts `5 exercises · 14 sets` (`1 exercise · 1 set`) |

Not translated, in either language: exercise names, program day titles, `RIR` / `Failure` intensity text, notes.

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
   ├─ i18n/                           (§2.4; contract files written by Phase 0, owned by D afterwards)
   │  ├─ locale.ts                    D   (contract)
   │  ├─ messages.ts                  D   (contract)
   │  ├─ types.ts                     D   (contract)
   │  ├─ translate.ts                 D   (contract)
   │  ├─ I18nProvider.tsx             D   (contract)
   │  ├─ index.ts                     D   (contract)
   │  ├─ repoErrorText.ts             D   (Phase 0 stub, D implements)
   │  ├─ i18n.test.ts                 D
   │  ├─ noHardcodedStrings.test.ts   D
   │  ├─ tr/
   │  │  ├─ index.ts                  Phase 0, frozen (merges the 11 namespaces)
   │  │  ├─ common.ts, nav.ts, pwa.ts                      D
   │  │  ├─ domain.ts                                      A
   │  │  ├─ today.ts, workout.ts, program.ts, exercises.ts B
   │  │  └─ progress.ts, history.ts, settings.ts           C
   │  └─ en/                          same file names and same owners as tr/ (index.ts: Phase 0, frozen)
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
3. Create the **i18n contract** from §2.4: `src/i18n/{locale,messages,types,translate,I18nProvider,index}.ts(x)` verbatim and working (they are small), `repoErrorText.ts` as a stub, `tr/index.ts` and `en/index.ts` listing all 11 namespaces, and one stub pair per namespace (`tr/<ns>.ts`, `en/<ns>.ts`). `common` and `domain` are populated with the seed keys of §2.4.4 in both languages; the other nine stubs are empty (`{}`). Add `language: 'tr'` to `DEFAULT_SETTINGS` (already in §2.1).
4. Create **stub files with the exact exported signatures** for every cross-package import, so every package compiles from the first minute:
   - **A stubs:** `src/data/index.ts` (the real re-export list from §3.2), `createRepository.ts`, `RepositoryContext.tsx`, `hooks.ts`, `storagePersistence.ts`, and `src/domain/{calc,sessionOps,programOps,dates,format,ids}.ts`. Function bodies `throw new Error('TODO')`, except `dayLabel`, `muscleGroupLabel`, `dayTitle` and `sessionTitle`, which are one-line wrappers over `translate()` and are implemented in Phase 0. Every stub that formats text already has the final `locale` parameter.
   - **D stubs:** each `src/components/ui/*` file with a minimal working render (for example, `BottomSheet` renders children when open), `toast.ts` (console.log), and `src/styles/global.css` (empty).
   - **B/C stubs:** each screen file in §4.1 exporting `XScreen` that renders `<h1>XScreen</h1>`.
   - **D:** a minimal `main.tsx`, `App.tsx` and `routes.tsx` wiring the routes.
5. `npm run typecheck` must pass (this also proves every `en/<ns>.ts` matches its `tr/<ns>.ts`). Commit "Phase 0 bootstrap".
6. From here on, **file ownership is as listed in §5**. Owners overwrite their stubs.

### Package A: Data layer, domain logic, seed, tests
- **Owns:** `src/data/**`, `src/domain/**`, `src/test/**`, `vitest.config.ts`, `src/i18n/tr/domain.ts`, `src/i18n/en/domain.ts`.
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
  - Every text-producing function takes `locale` and matches §3.3 in both languages. `domain.*` has identical key sets in tr and en (enforced by types).
  - `Settings.language` defaults to `'tr'`, round-trips through `updateSettings`, export/import, and survives `wipeAll()`. A backup without `language` imports as `'tr'`. Sessions started from a free workout or an untitled day have `title === null`. The seed's thu/sun titles are `''`.

### Package B: Workout logging and program editing
- **Owns:** `src/features/workout/**`, `src/features/program/**`, `src/features/exercises/**`, `src/i18n/{tr,en}/{today,workout,program,exercises}.ts`.
- **Consumes:** `src/data` (`useRepository`, `useRepoQuery`, types), `src/domain/*` functions, `src/components/ui/*`, and the global CSS classes.
- **Provides:** `TodayScreen`, `WorkoutScreen`, `ProgramScreen` and `ProgramDayScreen` (named exports at the §4.1 paths), and `ExercisePicker`.
- **Acceptance** (at 375×812, with `VITE_REPO=memory` or dexie):
  - Today defaults to the current weekday. Rest days show the rest message, and another day can still be started.
  - Starting Monday shows 7 cards with the correct targets. Logging a set takes **≤ 2 taps** when last-time placeholders exist (tap ✓).
  - Decimal comma input "82,5" stores 82.5.
  - Progression badge: if last time every Lateral Raise set was ≥ 10 reps across 3 sets at 10 kg, the badge reads "↑ Ağırlığı artır: 12,5 kg dene" (en "↑ Increase weight: try 12.5 kg").
  - Swap, add and remove exercise in a session do not change `getProgramDay`.
  - A reload mid-workout restores every typed and done set. Today then shows "Devam eden antrenman".
  - Finish removes undone sets, navigates to `/history/:id`, and toasts new PRs.
  - Program editor: add, remove, reorder (↑/↓), and edit sets, reps and intensity all persist across reload. Invalid ranges show the localized (tr/en) validation message and are not saved.
  - Every tappable element is ≥ 44×44 px, and there is no horizontal scroll at 375 px.
  - Unit tests for `workoutHelpers.ts` pass.
  - No hardcoded UI strings: every text is a `today.*` / `workout.*` / `program.*` / `exercises.*` (or `common.*`) key. Switching the language in Settings updates these screens immediately. Exercise names and day titles never change. Typing `82,5` or `82.5` both store 82.5 and display with the locale's separator.

### Package C: Progress, history, settings
- **Owns:** `src/features/progress/**`, `src/features/history/**`, `src/features/settings/**`, `src/i18n/{tr,en}/{progress,history,settings}.ts`.
- **Consumes:** `src/data`, `src/domain/*`, `src/components/ui/*`, global CSS.
- **Provides:** `ProgressScreen`, `ExerciseProgressScreen`, `HistoryScreen`, `SessionDetailScreen`, `SettingsScreen`.
- **Acceptance:**
  - The chart renders correctly for 0, 1, 2 and 100+ points, and switches between the 3 metrics and 4 ranges.
  - Tapping near a point shows its tooltip.
  - PR card values match `computeRecords`.
  - History is grouped by month and paginates. Session detail shows "Atlandı" for empty entries. Delete removes the session from history and from the progress charts.
  - Export produces a valid `BackupFile` named `overload-backup-YYYY-MM-DD.json`. It uses the share sheet on iOS and a download on desktop.
  - Import shows the counts confirmation, and an invalid file gives an error toast with no data change.
  - The storage status section shows persisted/usage, and the request button re-reads status.
  - `chartScale.test.ts` passes.
  - The Settings "Dil / Language" control switches the whole app immediately and persists across reload. Dates, weights, numbers and durations on every C screen follow the language (tr `82,5` / `8.420` / `3 Ara`, en `82.5` / `8,420` / `Dec 3`). The wipe confirmation word follows the language.

### Package D: PWA shell, layout, theme, deploy
- **Owns:** `index.html`, `vite.config.ts`, `pwa-assets.config.ts`, `README.md`, `.github/**`, `public/**`, `src/main.tsx`, `src/vite-env.d.ts`, `src/app/**`, `src/components/ui/**`, `src/styles/**`, `src/i18n/**` (core files, `{tr,en}/{common,nav,pwa}.ts`, the tests; NOT the namespace files owned by A, B and C).
- **Consumes:** `createRepository`, `RepositoryProvider`, `useRepoQuery`, `requestPersistentStorage`, `getStorageStatus`, and the screen components (by the fixed paths and names).
- **Provides:** the §4.2 UI primitives, the CSS contract, routing, the layout, and PWA/deploy.
- **Acceptance:**
  - `npm run build` produces `dist/` with `manifest.webmanifest`, `sw.js` and all icons.
  - Lighthouse PWA "installable" checks pass when served via `npm run preview`.
  - With `BASE_PATH=/overload/`, all assets, the manifest scope/start_url and the SW scope use that prefix. Verify with `vite preview --base`.
  - Offline: after the first load, DevTools offline plus a reload still boots the app and data loads.
  - Safe areas are honored on an iPhone with a notch, and content is never under the status bar or home indicator.
  - The bottom nav hides while an input is focused.
  - The iOS install hint appears only in iOS Safari, not in standalone. It can be dismissed persistently.
  - The update prompt appears after deploying a new build and never auto-reloads.
  - The ErrorBoundary catches screen errors.
  - `I18nProvider` sets `<html lang>` at runtime, switches without reload, and the boot splash and error screens use the stored language (no flash of Turkish for English users). The manifest keeps `lang: 'tr'`. The i18n tests of §7.1 pass.
  - The GitHub Actions workflow is valid. Optionally lint it with `actionlint`.

### Integration order
1. Phase 0 (stubs + contracts) → spawn A, B, C and D in parallel.
2. **A1** lands first. B and C switch from "stub throws" to the real memory repo, and the app runs end-to-end in memory.
3. **D** core (UI primitives, CSS, layout, routing) lands in parallel. B and C styling becomes final.
4. **A2/A3** land: the Dexie default, plus backup and persistence. Nothing changes for B, C or D.
5. B and C finish. D finishes PWA and deploy. Each namespace file has exactly one owner, so the dictionaries never conflict. A missing EN key in any package shows up as a typecheck error in that package's `en/<ns>.ts`.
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

`programOps.test.ts`: move at edges is a no-op; `validateProgramItem` returns the right `MessageRef` key and params for each failure, and every returned key renders in both languages.

`format.test.ts`:
- parseDecimal handles '82,5', '82.5', ' 80 ', '' and 'abc' (same result whatever the UI language).
- Per locale: formatKg(82.5,'tr') = '82,5' and formatKg(82.5,'en') = '82.5'; formatNumber(8420,'tr') = '8.420' and (8420,'en') = '8,420'; formatDate('2026-12-12','tr') = '12 Ara 2026' and 'en' = 'Dec 12, 2026'; formatDateShort → '12 Ara' / 'Dec 12'; formatMonthYear → 'Aralık 2026' / 'December 2026'; formatDuration(65,…) = '1 sa 5 dk' / '1 h 5 min' and (48,…) = '48 dk' / '48 min'; formatSets([{weightKg:82.5,reps:6}],…) = '82,5×6' / '82.5×6'; formatTime → '18:42' / '6:42 PM'.
- muscleGroupLabel('shoulders', 'tr'|'en') = 'Omuz' / 'Shoulders'. dayTitle: non-empty title returned verbatim in both locales; `''` + rest → 'Dinlenme' / 'Rest day'; `''` + not rest → long weekday. sessionTitle: stored title verbatim; null + dayKey → long weekday; null + no dayKey → 'Serbest antrenman' / 'Free workout'.
- normalizeForSearch('İncline ŞIK') = 'incline sik'.

`dates.test.ts`: dayKeyForDate for all 7 days; todayLocal near midnight uses local time, not UTC. `dayLabel` returns the 14 labels for both locales.

`queries.test.ts`:
- Last performance excludes in-progress sessions, deleted sessions and `excludeSessionId`.
- An exercise appearing twice in one session merges.
- Sessions with only undone sets are skipped.
- History is sorted ascending.

`src/i18n/i18n.test.ts` (D):
- The `tr` and `en` dictionaries have identical key sets (also enforced by types), and every key starts with its file's namespace prefix.
- For each key, the set of `{placeholders}` is identical in tr and en, plain strings stay plain and plural objects stay plural in both.
- `translate()`: interpolation, an unknown placeholder is left as is, plural selection (`count` 1 vs 2 in en; tr always the same text), a missing key returns the key.
- `readBootLocale()` falls back to 'tr' for missing or invalid values and when `localStorage` throws.
- No value in either dictionary is empty (except where explicitly intended).

`src/i18n/noHardcodedStrings.test.ts` (D): scans `src/app`, `src/components`, `src/features` (`.ts`/`.tsx`, not tests) with `fs` and fails on Turkish-only characters (`çğıöşüÇĞİÖŞÜ`) in code outside comments. It is a cheap guard for rule 7; Turkish text lives only in `src/i18n/tr/` and in `src/data/seed.ts`.

Repository contract tests run against both memory and Dexie (§6 A). They also cover: `language` defaults to 'tr', persists through `updateSettings`, is rejected when invalid, is kept by `wipeAll()`; `startSession(null)` yields `title === null`. `backup.test.ts` covers the roundtrip and rejection cases: wrong app id, unknown version, dangling exerciseId, 6 program days, invalid `settings.language`; plus acceptance of a backup without `settings.language` (→ 'tr') and the legacy 'Serbest antrenman' title normalization. `seed.test.ts` also checks the thu/sun titles are `''` and that no seed string other than exercise names and the user's day titles is present.

B: `workoutHelpers.test.ts`. C: `chartScale.test.ts`.

### 7.2 End-to-end manual/browser scenario (Chrome DevTools device mode 375×812 or the in-app browser; then a real iPhone)
Run against `npm run build && npm run preview`, with `BASE_PATH=/overload/` to also test the base path. Steps 1–15 run in the default Turkish UI (the quoted strings are the TR values); step 16 covers the language switch.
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
16. **Language switch.** Ayarlar → "Dil / Language" → "English".
    - Without a reload: the tab bar reads Today / Program / Progress / History / Settings, `<html lang>` is `en`, the Settings headings are English, and the weight increment options read 1 / 1.25 / 2.5 / 5 kg.
    - Today: weekday chips Mon…Sun and the button "Start Workout". Program day titles stay Turkish ("Göğüs / Omuz / Triceps"); Thursday and Sunday read "Rest day".
    - Progress: exercise names are unchanged ("Lateral Raise"), muscle groups are English ("Shoulders"), dates read "Dec 12, 2026" and weights "82.5 kg". Start a workout and type `82,5` in one set and `82.5` in another: both store 82.5 and display "82.5".
    - Reload: the splash reads "Loading…", the app stays in English, `<html lang="en">`.
    - Export, wipe (the confirmation word is "DELETE"; the language stays English), import: the language is still English. Switch back to "Türkçe": everything is Turkish again at once, and `<html lang="tr">`.

---

## 8. Risks and open questions

**Risks**
- **iOS storage eviction or loss** (also caused by the user clearing Safari data or deleting the home-screen app). Mitigations: `persist()` (honored on iOS 17+; best-effort elsewhere), the 7-day backup reminder, and the share-sheet export. These lower the risk but don't remove it until cloud sync arrives.
- **Separate storage for the Safari tab and the home-screen app on iOS.** Data typed in Safari doesn't appear in the installed app. The install hint warns about this; the user should install before the first real workout.
- **Origin lock-in.** Changing the host, repo name or domain means an empty database, so data has to be moved with export/import. Decide the final URL before real use.
- **Wake Lock in iOS standalone PWAs** was unreliable before iOS 18.4. It is feature-detected and optional.
- **Parallel-agent drift.** Contracts are frozen, stubs exist from Phase 0, and ownership is strict. Any needed contract change goes through the lead.
- **Translation drift and hardcoded strings.** Two languages double the text surface. Mitigations: one dictionary file per namespace per language with a single owner, EN typed against TR (a missing key fails typecheck), placeholder-parity and no-hardcoded-string tests, and a shared glossary (§4.6). Wording quality of the EN strings is not machine-checkable; the lead reviews them once.

**Open questions for the user**
1. GitHub username and repo name, which determine the final URL and `BASE_PATH`. Or do you prefer Cloudflare Pages (its own origin, root path)?
2. Weight increment default is 2,5 kg. Do you prefer 1,25 or 5 for some machines? A per-exercise increment could come in v2.
3. Should the progression hint also suggest "add reps" when not all sets hit the top of the range? Currently it only suggests weight increases.
4. Should past sessions allow editing the date (for logging a forgotten workout)? This is not in v1.
5. Should the Leg Press (üstten) and Cable Crunch rows get an intensity note? The seed leaves them blank.
6. v2 candidates: bodyweight tracking, mobility routine, rest timer, per-exercise increment, Supabase sync, light theme.
7. English dates use the US order ("Dec 12, 2026") from `en-US`. Would the user prefer day-first English dates ("12 Dec 2026", `en-GB`) to match Turkish? It is one line in `LOCALE_TAGS`.

### Critical Files for Implementation
- src/data/types.ts
- src/data/repository.ts
- src/i18n/translate.ts (with src/i18n/tr/index.ts)
- src/domain/calc.ts (with src/domain/sessionOps.ts)
- src/features/workout/WorkoutScreen.tsx
- vite.config.ts (base path, PWA manifest, service worker)

---

## 9. v1.1 changes (user feedback after first E2E) — overrides earlier sections where they conflict

### 9.1 Contract changes (FIXED; package A applies them to `src/data/types.ts` first)
- `Exercise.alternativeIds?: string[]` — ids of alternative exercises (per exercise, not per program item; missing = `[]`). `updateExercise` accepts it. Validation: ids must exist, no self-reference, no duplicates. Backup validation accepts/validates it.
- `Settings.restSeconds: number` — default rest timer duration, default `120`, allowed 30–600 in steps of 15. `updateSettings` validates it (`INVALID_REST_SECONDS`, mapped by `repoErrorText`). Backups without it import as 120. `wipeAll` resets it to 120.
- `ProgramItem.intensity` stays in the type but is **not shown or edited anywhere in v1.1** and is `''` in the seed.

### 9.2 Seed changes (A)
Shorter display names (ids stay the same):
Plate Loaded Chest Press → **Chest Press**; Smith Machine Low Incline Press → **Incline Press**; Plate Loaded Wide Grip Row → **Wide Grip Row**; Shoulder Press Machine → **Shoulder Press**; Chest Fly Machine → **Chest Fly**; Cable Rear Delt Fly → **Rear Delt Fly**; Overhead Rope Extension → **Overhead Extension**. Others unchanged.
Wednesday (Bacak / Karın) becomes, in order: Leg Press 2×6-8; Leg Extension 2×8-10; Lying Leg Curl 3×8-10; **Hip Adduction 2×10-12** (new, legs); **Hip Abduction 2×10-12** (new, legs); Cable Crunch 3×10. "Leg Press (üstten ayak yerleşimi)" is removed from the program (the exercise may remain in the library).
All intensity values are `''`. No migration for existing installs is needed (app not deployed yet).

### 9.3 Workout screen: one exercise at a time (B)
- After "Antrenmanı Başlat", WorkoutScreen shows **one exercise at a time** in session order, with a progress indicator ("3 / 6"), Previous / Next buttons (Next on the last one → finish flow), and swipe is optional.
- An **"Sıra" / "Order" sheet** lists all entries (done/partial/untouched state): tap to jump to any exercise; move up/down to reorder (`moveEntry`).
- **Alternatives:** the entry menu has "Alternatif" / "Alternative": shows the exercise's `alternativeIds` first, then the full picker; choosing one calls `swapEntryExercise`. In the program item editor, the user can manage the exercise's alternatives (`updateExercise({alternativeIds})`).
- **Rest timer:** marking a set done (✓) starts a rest countdown of `settings.restSeconds` in a compact sticky bar above the bottom area: remaining mm:ss, −15 s / +15 s, Skip. Timer is computed from an absolute end timestamp (persisted in localStorage per session) so it stays correct after screen lock / reload. At zero: `navigator.vibrate` where supported, a short WebAudio beep, and a visual state; it auto-hides after a few seconds. Starting a new set's ✓ restarts it.
- **Exercise icons:** `src/features/exercises/ExerciseIcon.tsx` (B) renders a small inline-SVG icon per `MuscleGroup` (chest, shoulders, back, biceps, triceps, legs, abs, other), used in Today list, workout, program screens and the picker. No icon library.
- Intensity (RIR/Failure) is not shown anywhere.

### 9.4 Today day selector (B)
- Seven equal-width day chips in a single row that fits 343px with no horizontal scroll; rest days muted; today marked (dot/underline); selected chip filled.
- If the user hasn't picked a day manually, re-evaluate today's weekday on `visibilitychange` (review minor 2).

### 9.5 Settings (C)
- New "Dinlenme süresi" / "Rest time" control (stepper or segmented 60/90/120/180 + custom ±15s) bound to `restSeconds`.
- Session detail / history must not show intensity.

### 9.6 Review fixes assigned in v1.1
- A: deep backup validation (M1): dates `YYYY-MM-DD` that parse, ISO datetimes that parse, unique string entry/set ids, boolean `done`, reps/weight ≥ 0, valid program items pointing to existing exercises, at most one live in_progress session, duplicate ids → `INVALID_BACKUP`, settings validated like `validateSettingsPatch`. `parseDecimal('-0')` → 0.
- B: commit NumberStepper drafts and flush debounces on `visibilitychange`→hidden and `pagehide` (M3); when editing a completed session, last-time values only from sessions dated before it (minor 3); `-0` normalised (minor 4).
- C: "last backup" shown in local date (minor 1).
- D: ref-counted body scroll lock in BottomSheet (M2); register the service worker in `main.tsx` outside React via `virtual:pwa-register`, error/boot screens call `updateSW(true)` if an update waits else navigate to `#/today` and reload (M4); ErrorBoundary/BootError show `repoErrorText`/generic text, never raw `error.message` (minor 5).

---

## 10. v1.2 changes (user feedback) — overrides earlier sections where they conflict

### 10.1 Today = only today's workout (B)
- Remove the 7-day chip row. Today shows **only today's program day** (by the device date, re-evaluated on `visibilitychange`): header with weekday + day title, the exercise list (icon, name, target "2 × 6–8", last-time line, progression badge), and a primary "Antrenmanı Başlat" that starts today's plan automatically.
- Secondary actions under it: **"Başka günün planı"** / "Another day's plan" opens a sheet listing the 5 program days (title + exercise count) → starts that day's plan; **"Sıfırdan başla"** / "Start from scratch" starts an empty session (`startSession(null)`), where the user adds exercises.
- Rest day: EmptyState "Bugün dinlenme günü" + the same two secondary actions.
- In-progress session card behavior unchanged.

### 10.2 Rest timer → simple count-up stopwatch (B, C)
- No configurable rest duration. Marking a set done (✓) starts/restarts a **count-up timer** ("Dinlenme 1:23" / "Rest 1:23") in the fixed bar above the nav, showing time since the last completed set. Buttons: reset/stop only (no −15/+15, no beep, no vibration). Computed from an absolute start timestamp persisted per session (survives lock/reload). It disappears when the session is finished.
- Settings: **remove the whole "Antrenman" section** (weight increment and rest time). `Settings.restSeconds` and `weightIncrementKg` stay in the type with their defaults (progression hint keeps using 2.5 kg); they are just not shown.

### 10.3 Exercise rename (A)
- `dumbbell-curl` display name "Dumbbell Curl" → **"Preacher Curl"** (seated, upper arms on an inclined pad). "Incline Dumbbell Curl" (on an incline bench, arms hanging) stays and stays first on Tuesday. Ids unchanged.

### 10.4 Progress grouped (C)
- ProgressScreen: SegmentedControl **"Günler" / "Bölgeler"** ("Days" / "Muscles"), remembered in localStorage.
  - Days: one section per non-rest program day in weekday order (header: weekday + day title), exercises in **program order**; an exercise in several days appears under each. Exercises with history but in no program day go to a final "Diğer" / "Other" section.
  - Muscles: one section per MuscleGroup (fixed order chest, shoulders, back, biceps, triceps, legs, abs, other), exercises alphabetical; never-logged exercises shown muted.
  - Each row: icon, name, last top set ("Son: 82,5 kg × 6 · 3 Ara"), and a small trend arrow vs the previous session (↑ / → / ↓ by top-set weight).
- Search stays and filters across sections.

### 10.5 History by week (C, B)
- HistoryScreen groups sessions by **ISO week (Mon–Sun)**, newest first. Each week card: date range ("8–14 Ara"), a row of the 5 program days (Pzt Sal Çar Cum Cmt) marked done ✓ / missed (–) / upcoming (for the current week), and "3/5 antrenman" adherence; below, the week's sessions (weekday, title, duration, sets count). Tap a session → detail.
- **Remove total volume (kg)** from history rows, session detail stats and the finish sheet (B). Stats show duration, exercises, sets.

### 10.6 Icons redo (icon design agent; owns `src/features/exercises/ExerciseIcon.tsx` only)
- The current muscle-group icons look poor. Redesign them as a coherent, recognizable set (consistent stroke width, 24×24 grid, rounded caps, currentColor), legible at 20–28px on the dark theme. Same exported signature.

## 11. v1.3 changes (user feedback after real-phone use) — overrides earlier sections where they conflict

### 11.1 Warm-up sets (A, B, C)
- `SetLog` gets an optional field **`warmup?: boolean`** (absent/false = working set). No Dexie version bump (not indexed). Backup validation (`src/data/backup.ts`) must accept it (boolean or absent) and reject other types.
- **Warm-up sets never count**: `doneSets`, `entryMetrics`, `sessionStats` (set counts), `computeRecords`/`findNewRecords`, `progressionHint`, "last time" lines, progress history and adherence all ignore sets with `warmup === true`. Add tests.
- `sessionOps`: `addSet(s, entryId, { warmup: true })` already works via `partial`; add `addWarmupSet(s, entryId)` that inserts the warm-up set **after the last existing warm-up set (i.e. before all working sets)**, prefilled from the previous warm-up set if any, else empty. Removing works as for normal sets.
- Workout UI (B): on each exercise, a small secondary button **"+ Isınma" / "+ Warm-up"** next to "+ Set". Warm-up rows are listed first, labelled **"I"** (instead of the set number) with a muted style; working sets keep numbering 1, 2, 3… The ✓ on a warm-up set also starts/restarts the rest stopwatch. Ghost/placeholder values for warm-up rows come only from earlier warm-up rows, never from last session's working sets.
- Session detail (C): warm-up sets shown muted with "I" label; set counts exclude them.

### 11.2 Remove estimated 1RM from the UI (C)
- Remove e1RM everywhere visible: Progress metric toggle (keep only "En ağır set" / top weight and, if present, the other non-volume metric), PR list's e1RM row, session detail e1RM line. Delete unused i18n keys in C's namespaces. Domain may keep `epley1RM`/`bestE1RM` internally (no type churn); A does not need to change anything for this.

### 11.3 Progress: collapsed regions (C)
- Default view becomes **"Bölgeler"** (stored preference still wins if the user chose one).
- In both views every section is an **accordion, collapsed by default**: header row = icon (Muscles view) / weekday (Days view), section name, exercise count, chevron. Tap to expand/collapse; multiple can be open. Expanded set is remembered in localStorage (`overload.progressOpen.<view>`).
- While the search box has text, all sections with matches are shown expanded (without changing the remembered set); clearing search restores it.
- Header rows are ≥ 48px tall, full-width tap target, `aria-expanded`.

### 11.4 Rest stopwatch 3-minute alert (B)
- Constant `REST_ALERT_SECONDS = 180`. When the running stopwatch reaches 3:00: the bar switches to an alert style (danger/warn color, text "Dinlenme 3:00+ · Sıradaki set!" / "Rest 3:00+ · Next set!"), a short beep plays once (Web Audio oscillator, ~0.25 s, two pulses), and `navigator.vibrate?.(200)` is called (Android only; iOS ignores). Fires once per rest period; a new ✓ resets it.
- iOS requires audio unlock: create/resume a single shared `AudioContext` inside the ✓ tap handler (user gesture) so the later beep can play. If audio fails, fail silently.
- If the app was in the background when 3:00 passed, do **not** beep on return; just show the alert style.
- No push / lock-screen notifications (not possible for an iOS PWA without a server — decided by the user).

### 11.5 Icons from an open icon set (icon agent; owns `src/features/exercises/ExerciseIcon.tsx` + the attribution line spec below)
- Replace the hand-drawn icons with icons from **game-icons.net** (CC BY 3.0, source repo github.com/game-icons/icons). Pick one icon per MuscleGroup that clearly reads as that body part / exercise (chest, shoulders, back, biceps, triceps, legs, abs, other). Embed the SVG path data inline (no runtime fetch, no new dependency), viewBox `0 0 512 512`, `fill="currentColor"`, same exported signature `ExerciseIcon({ group, size })`.
- Record each chosen icon's name and author in a comment at the top of the file.
- Attribution (C renders it): Settings, at the bottom in the "Hakkında"/about area, a muted line "İkonlar: game-icons.net (CC BY 3.0)" / "Icons: game-icons.net (CC BY 3.0)" linking to https://game-icons.net. README gets the same line (orchestrator).

## 12. v1.3b — Exercise equipment variants (user request) — overrides earlier sections where they conflict

The same movement is done with different equipment (e.g. Incline Press: barbell / dumbbell / machine / Smith). Each variant is a **separate exercise** (own history, progress and records — kg are not comparable across equipment), linked by a shared `family`.

### 12.1 Data model (A)
- `export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'smith' | 'cable';`
- `Exercise` gains `family?: string` (movement key, shared by variants) and `equipment?: Equipment`. Both optional (user-created exercises may omit them; then family = none).
- `EQUIPMENT_LABEL: Record<Equipment, string>` in `src/domain/` = `{ barbell: 'Barbell', dumbbell: 'Dumbbell', machine: 'Machine', smith: 'Smith', cable: 'Cable' }` — English in both UI languages (exercise naming rule).
- Domain helpers (A, pure, tested):
  - `variantsOf(ex: Exercise, all: Exercise[]): Exercise[]` — non-deleted exercises with the same `family`, ordered by EQUIPMENT order above; `[ex]` if no family.
  - `exerciseLabel(ex: Exercise, all: Exercise[]): { name: string; equipment: string | null }` — `equipment` is the EQUIPMENT_LABEL only when the family has ≥ 2 non-deleted variants, else null. UI renders `name` and, if present, a muted "· Dumbbell" suffix/chip.
- Repository: create/update exercise accept and validate `equipment` (one of the union) and `family` (non-empty string ≤ 60). Backup validation accepts both (absent or valid), rejects others.

### 12.2 Seed v2 + upgrade of existing data (A) — the user has real data on the phone: must be lossless
- `SEED_VERSION = 2`. Fresh installs seed v2 directly.
- Existing installs with `seedVersion === 1`: on open, run a one-time **upgrade** (both Dexie and Memory repos, in one transaction): for each seed exercise id below that still exists, set `family`/`equipment` **only if absent** (never rename, never touch user-edited fields otherwise); insert the new variant exercises whose ids don't exist yet; set `seedVersion = 2`. Never modify sessions, program, or user-created exercises. Idempotent. Tests: upgrade on a populated v1 DB keeps all sessions/program/exercises identical except the added fields + new rows.
- Existing seed exercises → family / equipment (current program keeps pointing to these ids):
  | id | family | equipment |
  |---|---|---|
  | plate-loaded-chest-press | chest-press | machine |
  | smith-low-incline-press | incline-press | smith |
  | chest-fly-machine | chest-fly | machine |
  | shoulder-press-machine | shoulder-press | machine |
  | lateral-raise | lateral-raise | dumbbell |
  | cable-rear-delt-fly | rear-delt-fly | cable |
  | triceps-pushdown | triceps-pushdown | cable |
  | overhead-rope-extension | overhead-extension | cable |
  | lat-pulldown | lat-pulldown | cable |
  | plate-loaded-wide-grip-row | wide-grip-row | machine |
  | cable-row | cable-row | cable |
  | incline-dumbbell-curl | incline-curl | dumbbell |
  | dumbbell-curl (Preacher Curl) | preacher-curl | dumbbell |
  | hammer-curl | hammer-curl | dumbbell |
  | leg-press, leg-press-high-feet | leg-press | machine |
  | leg-extension | leg-extension | machine |
  | lying-leg-curl | lying-leg-curl | machine |
  | hip-adduction | hip-adduction | machine |
  | hip-abduction | hip-abduction | machine |
  | cable-crunch | cable-crunch | cable |
- New variant exercises (id = `<family>-<equipment>`, name = the family's display name, same muscleGroup as its family):
  - chest-press (name "Chest Press", chest): barbell, dumbbell, smith
  - incline-press ("Incline Press", chest): barbell, dumbbell, machine
  - chest-fly ("Chest Fly", chest): cable, dumbbell
  - shoulder-press ("Shoulder Press", shoulders): barbell, dumbbell, smith
  - lateral-raise ("Lateral Raise", shoulders): cable, machine
  - rear-delt-fly ("Rear Delt Fly", shoulders): machine, dumbbell
  - overhead-extension ("Overhead Extension", triceps): dumbbell
  - lat-pulldown ("Lat Pulldown", back): machine
  - wide-grip-row ("Wide Grip Row", back): barbell
  - preacher-curl ("Preacher Curl", biceps): barbell, machine
  - hammer-curl ("Hammer Curl", biceps): cable
  - hip-adduction ("Hip Adduction", legs): cable
  - hip-abduction ("Hip Abduction", legs): cable
  (leg-press-high-feet keeps its own name; it shares the leg-press family but has the same equipment — `exerciseLabel` still shows no confusing duplicate because names differ.)

### 12.3 Workout: switch variant (B)
- On the exercise card, if `variantsOf(...)` has ≥ 2 entries, show a compact chip with the current equipment ("Smith ▾"). Tap → BottomSheet "Çeşit" / "Variant" listing all variants (ExerciseIcon with `exercise`, label, last-time line "Son: 80 kg × 6" or "Henüz yok"). Selecting swaps the entry for this session via `swapEntryExercise` (same duplicate rules as alternatives; done working sets → confirm like a swap).
- In the sheet, a checkbox **"Programda da bunu kullan"** / "Use this in the program too" (default off): if checked and the entry came from a program item, also update that program item's `exerciseId` (programOps / repository) so future sessions use the variant.
- Exercise picker (B): each variant is its own row shown as name + muted equipment suffix; search matches the equipment label too. Creating a custom exercise: optional equipment select (none / 5 options); no family.
- Program day editor (B): items show the equipment suffix; the item editor has the same variant chip/sheet to change the item's exercise to a sibling variant.
- Today list (B): show the equipment suffix.

### 12.4 Progress / history labels (C)
- Everywhere an exercise name is shown in progress, exercise progress screen title, PR list, history session detail: use `exerciseLabel` → name + muted "· Dumbbell" suffix. Each variant is its own row in Progress (Muscles view: within the group, sort by name then EQUIPMENT order; Days view: program order as before).
- Remove the game-icons attribution line from Settings (icons are now drawn in-house).

### 12.5 Icons (icon agent)
- `ExerciseIcon(p: { group: MuscleGroup; exercise?: { family?: string; equipment?: Equipment }; size?: number })` — pictogram of a figure performing the movement (pose from `family`) with an interchangeable equipment layer (from `equipment`); unknown family → group fallback. B and C pass `exercise={ex}` wherever an Exercise object is at hand.

### 12.6 Group variants under their movement (user follow-up) (B, C)
Listing every variant as its own flat row is noisy. Wherever exercises are **listed for browsing/choosing**, show **one row per family**; a family with ≥ 2 variants expands inline (chevron, `aria-expanded`) to its variant rows. Single-variant families / no-family exercises behave as plain rows.
- **Progress, Muscles view (C):** family row = icon (default/most-recently-used variant), family name, "Son: …" of the most recently performed variant (with its equipment suffix) or "Henüz yok", trend arrow; expanded → one sub-row per variant (equipment label, last top set or muted "Henüz yok"), logged variants first then the rest in equipment order; tapping a sub-row opens that variant's progress screen. Family rows collapsed by default; search matching a family name or an equipment label auto-expands it. Days view unchanged (program items are a single concrete variant).
- **Exercise picker (B):** one row per family; tapping a multi-variant family expands equipment choices (chips or sub-rows with icon + equipment label); tapping one selects that exact exercise. Duplicate/disabled rules apply per variant. Search on an equipment label shows the family expanded with matches.
- Variant sheet on the workout card and program item editor stay as in §12.3 (already per-family).
- Session detail / history keep showing the concrete variant name + suffix.

## 13. v1.3c — Fill the exercise library per region (user request)

The library only held the user's program (+ variants). Add the common gym exercises missing per region so the picker and Progress cover a normal gym. Names English, short; each row is a family with the listed equipment variants (id = `<family>-<equipment>`, or `<family>` for single-variant bodyweight families → use `<family>-bodyweight`).

### 13.1 New equipment value (A)
- `Equipment` gains **`'bodyweight'`** (label "Bodyweight"), order: barbell, dumbbell, machine, smith, cable, bodyweight. For bodyweight sets the weight field means **added weight** (0 allowed) — no UI change needed.

### 13.2 New families (A seed; icon agent pictograms)
| region | family key | name | equipment |
|---|---|---|---|
| chest | decline-press | Decline Press | barbell, dumbbell, machine, smith |
| chest | dips | Dips | bodyweight, machine |
| chest | push-up | Push-up | bodyweight |
| shoulders | front-raise | Front Raise | dumbbell, cable |
| shoulders | upright-row | Upright Row | barbell, cable |
| shoulders | face-pull | Face Pull | cable |
| shoulders | arnold-press | Arnold Press | dumbbell |
| back | pull-up | Pull-up | bodyweight, machine |
| back | chin-up | Chin-up | bodyweight |
| back | bent-over-row | Bent Over Row | barbell, dumbbell, smith |
| back | t-bar-row | T-Bar Row | machine |
| back | straight-arm-pulldown | Straight Arm Pulldown | cable |
| back | deadlift | Deadlift | barbell |
| back | back-extension | Back Extension | bodyweight, machine |
| back | shrug | Shrug | barbell, dumbbell, machine, smith |
| biceps | biceps-curl | Biceps Curl | barbell, dumbbell, cable, machine |
| biceps | concentration-curl | Concentration Curl | dumbbell |
| triceps | skull-crusher | Skull Crusher | barbell, dumbbell |
| triceps | close-grip-press | Close Grip Press | barbell, smith |
| triceps | kickback | Kickback | dumbbell, cable |
| legs | squat | Squat | barbell, dumbbell, smith |
| legs | hack-squat | Hack Squat | machine |
| legs | lunge | Lunge | dumbbell, barbell |
| legs | bulgarian-split-squat | Bulgarian Split Squat | dumbbell, smith |
| legs | romanian-deadlift | Romanian Deadlift | barbell, dumbbell |
| legs | seated-leg-curl | Seated Leg Curl | machine |
| legs | hip-thrust | Hip Thrust | barbell, machine, smith |
| legs | glute-kickback | Glute Kickback | cable, machine |
| legs | standing-calf-raise | Standing Calf Raise | machine, smith |
| legs | seated-calf-raise | Seated Calf Raise | machine |
| abs | hanging-leg-raise | Hanging Leg Raise | bodyweight |
| abs | crunch | Crunch | bodyweight, machine |
| abs | ab-wheel | Ab Wheel | bodyweight |

### 13.3 Seed versioning (A)
- `SEED_VERSION = 3`. Generalize the upgrade: on open, if `seedVersion < SEED_VERSION` (and ≥ 1), run the same lossless step (fill absent family/equipment on known seed ids, insert seed ids that don't exist at all — tombstones count as existing — never touch sessions/program/user exercises), then set seedVersion = SEED_VERSION. v1→3 and v2→3 both work; tests for both. Fresh installs seed v3 directly. None of the new exercises go into the program.
- Name collisions with user-created exercises (same name, no equipment, e.g. a custom "Squat"): insert the seed variant anyway (the duplicate-name rule is for user input; seed rows bypass it) — and test that this doesn't break later renames of the user's exercise.

### 13.4 Icons (icon agent)
- A pose for every new family (+ equipment layer incl. a new `bodyweight` = no equipment / just the bar or bench the pose implies). Hanging poses (pull-up, chin-up, hanging leg raise) hang from a bar. Same style rules as §12.5; contact sheet as before.

### 12.7 Merge variants into "Alternatifler" (user follow-up) (B)
Variants and manual alternatives were two separate places, and for exercises like Chest Press the alternatives list was empty while the variants already are the natural alternatives. Merge them:
- **One sheet**, titled "Alternatifler" / "Alternatives", opened from both the card's ⋯ menu "Alternatif" item and the equipment chip ("Machine ▾"; chip still only when the family has ≥ 2 variants).
  - Section 1 **"Çeşitler" / "Variants"** — the family's other variants (current one marked ✓, disabled-if-in-session, last-time line), plus the "Programda da bunu kullan" checkbox (as §12.3).
  - Section 2 **"Diğer alternatifler" / "Other alternatives"** — the manual `alternativeIds` (as before). Only shown when non-empty; section headers only when both sections exist.
  - Empty state only if both are empty.
- **Program item editor:** the "Alternatifler" field lists the family variants automatically (read-only rows with equipment label, tap = switch the item to that variant, same as the chip) followed by the manual alternatives with add/remove as before. Never store variants in `alternativeIds`; when adding a manual alternative, exclude same-family variants from the picker.
- Remove the separate variant-only sheet if it becomes redundant (keep `VariantChip` as the opener).
